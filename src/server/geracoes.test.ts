import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import {
	confirmarEnvio,
	criarAmbiente,
	excluirAmbiente,
	excluirFoto,
	iniciarEnvio,
	listarAmbientes,
	obterAmbiente,
} from "./ambientes.server";
import { criarArmazenamento } from "./armazenamento.server";
import * as esquema from "./db/esquema.server";
import {
	executarGeracao,
	marcarFavorita,
	obterFoto,
	obterVersao,
	pedirGeracao,
	repetirGeracao,
} from "./geracoes.server";
import {
	calcularTamanhoDaSaida,
	criarGerador,
	lerConfigDeImagem,
} from "./openai.server";
import { criarOpenAIFalsa } from "./openai-falsa";
import { criarS3Falso } from "./s3-falso";

const banco = drizzle(new PGlite(), { schema: esquema });
await migrate(banco, { migrationsFolder: "drizzle" });
const s3 = criarS3Falso();
const openai = criarOpenAIFalsa();
const armazenamento = criarArmazenamento(s3.config);
const config = lerConfigDeImagem(openai.config);
const gerar = criarGerador(config, { limite: 3000, pausa: 1 });
afterAll(() => {
	s3.encerrar();
	openai.encerrar();
});

const MAE = "mae";
const OUTRO = "outro";
const LIMITES = { opcoes: 2, mensal: 6 };

// Um PNG de 1 pixel vira um JPEG de verdade, no tamanho da foto de teste.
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
	openai.situacao.falhas = [];
	openai.situacao.demora = 0;
	await banco.delete(esquema.user);
	await banco.insert(esquema.user).values([
		{ id: MAE, name: "", email: "mae@example.com" },
		{ id: OUTRO, name: "", email: "outro@example.com" },
	]);
	({ id: ambienteId } = await criarAmbiente(banco, MAE, "Sala"));
	const envio = await iniciarEnvio(banco, armazenamento, MAE, {
		ambienteId,
		largura: 400,
		altura: 300,
	});
	if (!envio) throw new Error("envio recusado");
	for (const url of Object.values(envio.urls)) {
		await fetch(url, { method: "PUT", body: new Uint8Array(JPEG) });
	}
	fotoId = envio.imagemId;
	await confirmarEnvio(banco, armazenamento, MAE, fotoId);
});

async function pedir(baseId = fotoId, pedido = "Mais plantas") {
	const resultado = await pedirGeracao(banco, MAE, { baseId, pedido }, LIMITES);
	if (!resultado.ok) throw new Error(resultado.motivo);
	return resultado.geracaoId;
}

const executar = (geracaoId: string) =>
	executarGeracao(banco, armazenamento, gerar, geracaoId);

async function ultima() {
	const foto = await obterFoto(banco, MAE, fotoId);
	if (!foto) throw new Error("foto não encontrada");
	return foto.geracoes[0];
}

async function consumo() {
	const [linha] = await banco.select().from(esquema.consumoMensal);
	return linha?.imagens ?? 0;
}

describe("gerar opções", () => {
	test("o pedido fica guardado e depois ganha as opções", async () => {
		const id = await pedir();
		expect(await ultima()).toMatchObject({ status: "pendente", versoes: [] });

		await executar(id);
		const geracao = await ultima();
		expect(geracao).toMatchObject({ status: "pronta", ehAjuste: false });
		expect(geracao.versoes).toHaveLength(2);
		// Mesma proporção da foto original, 4 por 3.
		expect(geracao.versoes[0]).toMatchObject({ largura: 1536, altura: 1152 });
		expect(s3.objetos.size).toBe(2 + 4);

		const [linha] = await banco.select().from(esquema.geracoes);
		expect(linha.custoMicrodolares).toBe(200 * 5 + 500 * 8 + 2000 * 30);
	});

	test("a OpenAI recebe o pedido, a foto e a ordem de não guardar", async () => {
		await executar(await pedir(fotoId, "Cortinas claras"));
		const [enviado] = openai.pedidos;
		expect(enviado).toMatchObject({ n: 2, size: "1536x1152", store: false });
		expect(enviado.prompt).toContain("Cortinas claras");
		expect(enviado.images).toHaveLength(1);
	});

	test("o ajuste parte da versão e leva a original como referência", async () => {
		await executar(await pedir());
		const versao = (await ultima()).versoes[0];
		await executar(await pedir(versao.id, "Sofá mais claro"));

		expect(openai.pedidos[1].images).toHaveLength(2);
		expect(openai.pedidos[1].images[0]).not.toEqual(
			openai.pedidos[0].images[0],
		);
		expect(openai.pedidos[1].images[1]).toEqual(openai.pedidos[0].images[0]);
		expect(await ultima()).toMatchObject({ ehAjuste: true, status: "pronta" });
	});

	test("entregue duas vezes, o pedido é atendido e cobrado uma vez só", async () => {
		const id = await pedir();
		await Promise.all([executar(id), executar(id)]);
		await executar(id);
		expect(openai.pedidos).toHaveLength(1);
		expect((await ultima()).versoes).toHaveLength(2);
	});
});

describe("quando dá errado", () => {
	test("falha passageira é tentada de novo sozinha", async () => {
		openai.situacao.falhas = [{ status: 500 }];
		await executar(await pedir());
		expect(openai.pedidos).toHaveLength(2);
		expect((await ultima()).status).toBe("pronta");
	});

	test.each([
		[{ status: 400, code: "moderation_blocked" }, "recusado", 1],
		[{ status: 429, code: "insufficient_quota" }, "indisponivel", 1],
		[{ status: 401, code: "invalid_api_key" }, "indisponivel", 1],
	])("%p vira %s, sem insistir", async (falha, erro, chamadas) => {
		openai.situacao.falhas = [falha, falha];
		await executar(await pedir());
		expect(await ultima()).toMatchObject({ status: "erro", erro });
		expect(openai.pedidos).toHaveLength(chamadas);
	});

	test("o erro devolve o limite e permite tentar de novo", async () => {
		openai.situacao.falhas = [{ status: 500 }, { status: 500 }];
		const id = await pedir();
		expect(await consumo()).toBe(2);
		await executar(id);
		expect(await consumo()).toBe(0);

		// Dois toques no botão retomam uma vez só.
		await Promise.all([
			repetirGeracao(banco, MAE, id, LIMITES.mensal),
			repetirGeracao(banco, MAE, id, LIMITES.mensal),
		]);
		expect(await consumo()).toBe(2);
		await executar(id);
		expect((await ultima()).status).toBe("pronta");
	});

	test("sem resposta a tempo, o pedido termina em erro", async () => {
		openai.situacao.demora = 400;
		const apressado = criarGerador(config, { limite: 100, pausa: 1 });
		await executarGeracao(banco, armazenamento, apressado, await pedir());
		expect(await ultima()).toMatchObject({ status: "erro", erro: "demorou" });
	});

	test("pedido abandonado por um reinício não fica preso", async () => {
		const id = await pedir();
		await banco
			.update(esquema.geracoes)
			.set({
				status: "gerando",
				atualizadoEm: new Date(Date.now() - 6 * 60_000),
			})
			.where(eq(esquema.geracoes.id, id));
		expect(await ultima()).toMatchObject({ status: "erro", erro: "demorou" });
		expect(await consumo()).toBe(0);
	});

	test("foto excluída no meio não deixa arquivos para trás", async () => {
		openai.situacao.demora = 150;
		const trabalho = executar(await pedir());
		await Bun.sleep(60);
		await excluirFoto(banco, armazenamento, MAE, fotoId);
		await trabalho;
		expect(s3.objetos.size).toBe(0);
		expect(await banco.select().from(esquema.geracoes)).toHaveLength(0);
	});
});

describe("limite mensal", () => {
	test("pedidos simultâneos não passam do limite", async () => {
		const respostas = await Promise.all(
			Array.from({ length: 5 }, () =>
				pedirGeracao(banco, MAE, { baseId: fotoId, pedido: "x" }, LIMITES),
			),
		);
		expect(respostas.filter((r) => r.ok)).toHaveLength(3);
		expect(respostas.filter((r) => !r.ok)[0]).toMatchObject({
			motivo: "limite",
		});
		expect(await consumo()).toBe(6);
	});

	test("excluir versões não devolve o limite", async () => {
		await executar(await pedir());
		await excluirFoto(banco, armazenamento, MAE, fotoId);
		expect(await consumo()).toBe(2);
	});
});

describe("versões", () => {
	test("ninguém pede, vê ou favorita a partir da foto de outra pessoa", async () => {
		await executar(await pedir());
		const { id } = (await ultima()).versoes[0];
		expect(
			await pedirGeracao(
				banco,
				OUTRO,
				{ baseId: fotoId, pedido: "x" },
				LIMITES,
			),
		).toEqual({ ok: false, motivo: "nao_encontrada" });
		expect(await obterFoto(banco, OUTRO, fotoId)).toBeNull();
		expect(await obterVersao(banco, OUTRO, id)).toBeNull();
		expect(await marcarFavorita(banco, OUTRO, id, true)).toBe(false);
	});

	test("favoritas aparecem no ambiente, e versões não contam como fotos", async () => {
		await executar(await pedir());
		const { id } = (await ultima()).versoes[1];
		expect(await marcarFavorita(banco, MAE, id, true)).toBe(true);
		// Só versões podem ser favoritas.
		expect(await marcarFavorita(banco, MAE, fotoId, true)).toBe(false);

		const ambiente = await obterAmbiente(banco, MAE, ambienteId);
		expect(ambiente?.favoritas.map((v) => v.id)).toEqual([id]);
		expect(ambiente?.favoritas[0].fotoId).toBe(fotoId);
		expect(ambiente?.fotos).toHaveLength(1);
		expect(ambiente?.fotos[0]).toMatchObject({
			versoes: 2,
			emAndamento: false,
		});
		const [resumo] = await listarAmbientes(banco, MAE);
		expect(resumo).toMatchObject({ totalDeFotos: 1, capaId: fotoId });
	});

	test("excluir uma versão preserva os ajustes feitos a partir dela", async () => {
		await executar(await pedir());
		const [primeira, segunda] = (await ultima()).versoes;
		await executar(await pedir(primeira.id, "Mais claro"));
		await excluirFoto(banco, armazenamento, MAE, primeira.id);
		await excluirFoto(banco, armazenamento, MAE, segunda.id);

		// O pedido que ficou sem opções some; o ajuste continua.
		const foto = await obterFoto(banco, MAE, fotoId);
		expect(foto?.geracoes.map((g) => g.pedido)).toEqual(["Mais claro"]);
	});

	test("excluir o ambiente apaga fotos e versões do bucket", async () => {
		await executar(await pedir());
		await excluirAmbiente(banco, armazenamento, MAE, ambienteId);
		expect(s3.objetos.size).toBe(0);
	});
});

test("o tamanho da saída respeita as regras da API", () => {
	for (const [largura, altura] of [
		[2048, 1536],
		[1536, 2048],
		[2048, 922],
		[1000, 1000],
		[4000, 900],
	]) {
		const saida = calcularTamanhoDaSaida(largura, altura);
		const pixels = saida.largura * saida.altura;
		expect(saida.largura % 16).toBe(0);
		expect(saida.altura % 16).toBe(0);
		expect(pixels).toBeGreaterThanOrEqual(655_360);
		expect(pixels).toBeLessThanOrEqual(8_294_400);
	}
	expect(calcularTamanhoDaSaida(1536, 2048)).toEqual({
		largura: 1152,
		altura: 1536,
	});
});
