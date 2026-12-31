import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { criarAmbiente, excluirFoto } from "./ambientes.server";
import { criarArmazenamento } from "./armazenamento.server";
import {
	iniciarPergunta,
	obterConversa,
	repetirPergunta,
	responderPergunta,
} from "./conversa.server";
import * as esquema from "./db/esquema.server";
import {
	criarEstilo,
	excluirEstilo,
	listarEstilos,
	mudarEstilo,
} from "./estilos.server";
import { executarGeracao, obterFoto, pedirGeracao } from "./geracoes.server";
import { criarGerador, lerConfigDeImagem } from "./openai.server";
import { criarOpenAIFalsa } from "./openai-falsa";
import { criarIADeTexto, lerConfigDeTexto } from "./openai-texto.server";
import { criarS3Falso } from "./s3-falso";

const banco = drizzle(new PGlite(), { schema: esquema });
await migrate(banco, { migrationsFolder: "drizzle" });
const s3 = criarS3Falso();
const openai = criarOpenAIFalsa();
const armazenamento = criarArmazenamento(s3.config);
const tempos = { limite: 2000, pausa: 1 };
const ia = criarIADeTexto(lerConfigDeTexto(openai.config), tempos);
const gerar = criarGerador(lerConfigDeImagem(openai.config), tempos);
afterAll(() => {
	s3.encerrar();
	openai.encerrar();
});

const MAE = "mae";
const OUTRO = "outro";
const LIMITE = 5;
const JPEG = await new Bun.Image(
	Buffer.from(
		"iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
		"base64",
	),
)
	.resize(400, 300, { fit: "fill" })
	.jpeg()
	.bytes();

let ambienteId: string;
let fotoId: string;

beforeEach(async () => {
	s3.objetos.clear();
	openai.pedidos.length = 0;
	openai.conversas.length = 0;
	openai.situacao.falhas = [];
	await banco.delete(esquema.user);
	await banco.insert(esquema.user).values([
		{ id: MAE, name: "", email: "mae@example.com" },
		{ id: OUTRO, name: "", email: "outro@example.com" },
	]);
	({ id: ambienteId } = await criarAmbiente(banco, MAE, "Sala"));
	fotoId = await novaFoto();
});

async function novaFoto() {
	const [{ id }] = await banco
		.insert(esquema.imagens)
		.values({ ambienteId, largura: 400, altura: 300, enviadaEm: new Date() })
		.returning({ id: esquema.imagens.id });
	await armazenamento.salvar(MAE, id, { original: JPEG, miniatura: JPEG });
	return id;
}

async function perguntar(pergunta: string, foto = fotoId) {
	const resultado = await iniciarPergunta(
		banco,
		MAE,
		{ fotoId: foto, pergunta },
		LIMITE,
	);
	if (!resultado.ok) throw new Error(resultado.motivo);
	await responderPergunta(banco, armazenamento, ia, MAE, resultado.mensagemId);
	return resultado.mensagemId;
}

async function mensagens(foto = fotoId) {
	return (await obterConversa(banco, MAE, foto))?.mensagens ?? [];
}

async function consumo() {
	const [linha] = await banco.select().from(esquema.consumoMensal);
	return linha?.mensagens ?? 0;
}

describe("conversa", () => {
	test("as ideias marcadas viram uma imagem só, e as outras ficam de fora", async () => {
		await perguntar("Como deixar mais aconchegante?");
		const [mensagem] = await mensagens();
		expect(mensagem.status).toBe("pronta");
		expect(mensagem.ideias).toHaveLength(4);

		const [tapete, plantas, parede] = mensagem.ideias;
		const pedido = await pedirGeracao(
			banco,
			MAE,
			{
				baseId: fotoId,
				pedido: `${tapete.pedido}\n${parede.pedido}`,
				resumo: `${tapete.titulo} + ${parede.titulo}`,
			},
			{ opcoes: 1, mensal: 10 },
		);
		if (!pedido.ok) throw new Error(pedido.motivo);
		await executarGeracao(banco, armazenamento, gerar, pedido.geracaoId);
		expect(openai.pedidos).toHaveLength(1);
		const [{ prompt, n }] = openai.pedidos;
		expect(n).toBe(1);
		expect(prompt).toContain(tapete.pedido);
		expect(prompt).toContain(parede.pedido);
		expect(prompt).not.toContain(plantas.pedido);

		// Nas telas aparecem só os títulos, mais curtos.
		const foto = await obterFoto(banco, MAE, fotoId);
		expect(foto?.geracoes[0].pedido).toBe(
			"Tapete e manta + Parede verde-clara",
		);
	});

	test("a IA vê a foto, lembra o que foi dito e conhece os estilos", async () => {
		await criarEstilo(banco, MAE, {
			nome: "Praia",
			descricao: "tons de areia",
		});
		await perguntar("Primeira pergunta");
		await perguntar("Segunda pergunta");

		const [, segunda] = openai.conversas;
		expect(segunda.store).toBe(false);
		expect(segunda.instructions).toContain("Praia (tons de areia)");
		expect(segunda.input.map((item) => item.role)).toEqual([
			"user",
			"assistant",
			"user",
		]);
		expect(segunda.input[0].content).toBe("Primeira pergunta");
		expect(segunda.input[1].content).toContain("Tapete e manta");
		expect(JSON.stringify(segunda.input[2].content)).toContain("input_image");
		// A foto vai uma vez só, com a pergunta atual.
		expect(JSON.stringify(segunda.input).match(/data:image/g)).toHaveLength(1);
	});

	test("cada foto tem as próprias ideias, que somem junto com ela", async () => {
		const outra = await novaFoto();
		await perguntar("Sobre a primeira");
		await perguntar("Sobre a segunda", outra);

		expect((await mensagens()).map((m) => m.pergunta)).toEqual([
			"Sobre a primeira",
		]);
		expect((await mensagens(outra)).map((m) => m.pergunta)).toEqual([
			"Sobre a segunda",
		]);
		// A IA também não mistura uma foto com a outra.
		expect(JSON.stringify(openai.conversas[1].input)).not.toContain(
			"Sobre a primeira",
		);

		await excluirFoto(banco, armazenamento, MAE, outra);
		const restantes = await banco.select().from(esquema.mensagens);
		expect(restantes.map((m) => m.pergunta)).toEqual(["Sobre a primeira"]);
	});

	test("a falha devolve o limite e dá para tentar de novo", async () => {
		openai.situacao.falhas = [{ status: 500 }, { status: 500 }];
		const id = await perguntar("Vai falhar");
		expect(await mensagens()).toMatchObject([
			{ status: "erro", erro: "falhou" },
		]);
		expect(await consumo()).toBe(0);

		const tentativas = await Promise.all([
			repetirPergunta(banco, MAE, id, LIMITE),
			repetirPergunta(banco, MAE, id, LIMITE),
		]);
		expect(tentativas.filter((t) => t.ok)).toHaveLength(1);
		await responderPergunta(banco, armazenamento, ia, MAE, id);
		expect(await mensagens()).toMatchObject([{ status: "pronta" }]);
		expect(await consumo()).toBe(1);
	});

	test("pergunta abandonada por um reinício não fica presa", async () => {
		const resultado = await iniciarPergunta(
			banco,
			MAE,
			{ fotoId, pergunta: "Oi" },
			LIMITE,
		);
		if (!resultado.ok) throw new Error(resultado.motivo);
		await banco
			.update(esquema.mensagens)
			.set({ atualizadoEm: new Date(Date.now() - 120_000) })
			.where(eq(esquema.mensagens.id, resultado.mensagemId));
		expect(await mensagens()).toMatchObject([
			{ status: "erro", erro: "demorou" },
		]);
	});

	test("respeita o limite do mês", async () => {
		for (let i = 0; i < LIMITE; i++) await perguntar(`Pergunta ${i}`);
		expect(
			await iniciarPergunta(banco, MAE, { fotoId, pergunta: "Mais" }, LIMITE),
		).toEqual({ ok: false, motivo: "limite" });
	});

	test("ninguém lê nem escreve na conversa de outra pessoa", async () => {
		const id = await perguntar("Oi");
		expect(await obterConversa(banco, OUTRO, fotoId)).toBeNull();
		expect(
			await iniciarPergunta(banco, OUTRO, { fotoId, pergunta: "Oi" }, LIMITE),
		).toEqual({ ok: false, motivo: "nao_encontrada" });
		expect(await repetirPergunta(banco, OUTRO, id, LIMITE)).toEqual({
			ok: false,
			motivo: "nao_encontrada",
		});
	});
});

describe("estilos", () => {
	const PRAIA = { nome: "Praia", descricao: "tons de areia e linho" };
	const LIMITES = { opcoes: 1, mensal: 10 };

	test("o estilo entra no pedido, mesmo sem texto e depois de excluído", async () => {
		const { id } = await criarEstilo(banco, MAE, PRAIA);
		const pedido = await pedirGeracao(
			banco,
			MAE,
			{ baseId: fotoId, pedido: "", estiloId: id },
			LIMITES,
		);
		if (!pedido.ok) throw new Error(pedido.motivo);
		await excluirEstilo(banco, MAE, id);
		await executarGeracao(banco, armazenamento, gerar, pedido.geracaoId);

		expect(openai.pedidos[0].prompt).toContain(PRAIA.descricao);
		const foto = await obterFoto(banco, MAE, fotoId);
		expect(foto?.geracoes[0]).toMatchObject({
			pedido: "Deixar no estilo Praia",
			estilo: "Praia",
			status: "pronta",
		});
	});

	test("o estilo pronto vale para todos, sem precisar salvar", async () => {
		const pedido = await pedirGeracao(
			banco,
			MAE,
			{ baseId: fotoId, pedido: "", estiloId: "industrial" },
			LIMITES,
		);
		if (!pedido.ok) throw new Error(pedido.motivo);
		await executarGeracao(banco, armazenamento, gerar, pedido.geracaoId);
		expect(openai.pedidos[0].prompt).toContain("metal preto fosco");
		const foto = await obterFoto(banco, MAE, fotoId);
		expect(foto?.geracoes[0].estilo).toBe("Industrial");
	});

	test("cada pessoa só vê, usa e muda os próprios estilos", async () => {
		const { id } = await criarEstilo(banco, MAE, PRAIA);
		expect(await listarEstilos(banco, OUTRO)).toEqual([]);
		expect(await mudarEstilo(banco, OUTRO, id, PRAIA)).toBe(false);
		expect(await excluirEstilo(banco, OUTRO, id)).toBe(false);

		const { id: alheio } = await criarEstilo(banco, OUTRO, PRAIA);
		expect(
			await pedirGeracao(
				banco,
				MAE,
				{ baseId: fotoId, pedido: "x", estiloId: alheio },
				LIMITES,
			),
		).toEqual({ ok: false, motivo: "estilo_nao_encontrado" });
	});

	test("a descrição sugerida vem da imagem", async () => {
		expect(await ia.descreverEstilo(JPEG)).toMatchObject({
			nome: "Praia clara",
		});
	});
});
