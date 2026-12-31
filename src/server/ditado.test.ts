import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { criarAoVivo } from "../lib/ao-vivo";
import { embalarFala, juntarFala, lerAudio } from "../lib/ditado";
import * as esquema from "./db/esquema.server";
import { abrirDitado, ditar } from "./ditado.server";
import { esquemaDeAcesso } from "./openai-chamada.server";
import { criarOpenAIFalsa } from "./openai-falsa";
import { criarIADeVoz } from "./openai-voz.server";
import { acompanharPedido, criarRegistrador } from "./registro.server";

const banco = drizzle(new PGlite(), { schema: esquema });
await migrate(banco, { migrationsFolder: "drizzle" });
const openai = criarOpenAIFalsa();
const ia = criarIADeVoz(esquemaDeAcesso.parse(openai.config), {
	limite: 2000,
	pausa: 1,
});
afterAll(() => openai.encerrar());

const MAE = "mae";
const FALA = openai.situacao.fala;

beforeEach(async () => {
	openai.ditados.length = 0;
	openai.situacao.falhas = [];
	openai.situacao.fala = FALA;
	openai.situacao.caiApos = Number.POSITIVE_INFINITY;
	openai.aoVivo.sessoes.length = 0;
	openai.aoVivo.blocos = 0;
	await banco.delete(esquema.user);
	await banco
		.insert(esquema.user)
		.values({ id: MAE, name: "", email: "mae@example.com" });
});

// Passa por um envio de verdade, como o do navegador.
const receber = (dados: FormData) => new Response(dados).formData();

const audioDoCelular = (tipo = "audio/webm;codecs=opus", tamanho = 2000) =>
	receber(embalarFala(new Blob([new Uint8Array(tamanho)], { type: tipo })));

const ditarAgora = async (limite = 5) =>
	ditar(banco, ia, MAE, lerAudio(await audioDoCelular()), limite);

const usados = async () =>
	(await banco.select().from(esquema.consumoMensal))[0]?.ditados ?? 0;

describe("gravação inteira", () => {
	test("a fala vira texto, e a OpenAI sabe o formato e o idioma", async () => {
		expect(await ditarAgora()).toEqual({ ok: true, texto: FALA });
		expect(await usados()).toBe(1);

		const [enviado] = openai.ditados;
		expect(enviado.get("model")).toBe("gpt-transcribe");
		expect(enviado.getAll("languages[]")).toEqual(["pt"]);
		const arquivo = enviado.get("file") as File;
		expect(arquivo.name).toBe("fala.webm");
		expect(arquivo.size).toBe(2000);
	});

	test("falha passageira reenvia o mesmo áudio", async () => {
		openai.situacao.falhas = [{ status: 500 }];
		expect(await ditarAgora()).toEqual({ ok: true, texto: FALA });
		const tamanhos = openai.ditados.map((d) => (d.get("file") as File).size);
		expect(tamanhos).toEqual([2000, 2000]);
	});

	test("o que não deu certo não conta no mês", async () => {
		openai.situacao.falhas = [{ status: 500 }, { status: 500 }];
		expect(await ditarAgora()).toEqual({ ok: false, motivo: "falhou" });
		openai.situacao.falhas = [{ status: 429, code: "insufficient_quota" }];
		expect(await ditarAgora()).toEqual({ ok: false, motivo: "indisponivel" });
		expect(await usados()).toBe(0);
	});

	test("respeita o limite do mês sem chamar a OpenAI", async () => {
		await ditarAgora(1);
		expect(await ditarAgora(1)).toEqual({ ok: false, motivo: "limite" });
		expect(openai.ditados).toHaveLength(1);
	});

	test("silêncio não vira um texto vazio", async () => {
		openai.situacao.fala = "  ";
		expect(await ditarAgora()).toEqual({ ok: false, motivo: "nada" });
	});

	test("o que foi dito não aparece nos registros, só a duração e o custo", async () => {
		const linhas: string[] = [];
		const saida = criarRegistrador({
			formato: "json",
			nivel: "debug",
			escrever: (linha) => linhas.push(linha),
		});
		await acompanharPedido(
			new Request("http://localhost/_serverFn/ditarFn", { method: "POST" }),
			async () => {
				await ditarAgora();
				return { response: new Response() };
			},
			saida,
		);
		expect(linhas).toHaveLength(1);
		expect(linhas[0]).not.toContain("verde-clara");
		expect(JSON.parse(linhas[0])).toMatchObject({
			segundos: 4,
			custo_usd: 0.0003,
		});
	});
});

describe("ao vivo", () => {
	const bloco = new Int16Array(2400);

	async function acesso(limite = 5) {
		const aberto = await abrirDitado(banco, ia, MAE, limite);
		if (!aberto.ok) throw new Error(aberto.motivo);
		return aberto.acesso;
	}

	test("o celular recebe uma chave temporária, nunca a nossa", async () => {
		const { endereco, segredo } = await acesso();
		expect(endereco).toMatch(/^ws:.+\/realtime\?intent=transcription$/);
		expect(segredo).toBe("ek_teste");
		expect(openai.aoVivo.sessoes).toMatchObject([
			{
				expires_after: { seconds: 60 },
				session: {
					audio: {
						input: { transcription: { model: "gpt-live-transcribe" } },
					},
				},
			},
		]);
		expect(await usados()).toBe(1);
	});

	test("o texto cresce durante a fala, e nada se perde antes de conectar", async () => {
		const parciais: string[] = [];
		const aoVivo = criarAoVivo((texto) => parciais.push(texto));
		// Ela já está falando enquanto a conexão abre.
		for (let i = 0; i < 5; i++) aoVivo.enviar(bloco);
		aoVivo.conectar(await acesso());
		for (let i = 0; i < 5; i++) aoVivo.enviar(bloco);
		expect(await aoVivo.terminar()).toBe(FALA);
		expect(openai.aoVivo.blocos).toBe(10);
		expect(parciais.slice(0, 3)).toEqual([
			"Quero",
			"Quero uma",
			"Quero uma parede",
		]);
	});

	test("se a conexão cai, avisa para usar a gravação", async () => {
		openai.situacao.caiApos = 2;
		const aoVivo = criarAoVivo(() => {});
		aoVivo.conectar(await acesso());
		for (let i = 0; i < 6; i++) aoVivo.enviar(bloco);
		await expect(aoVivo.terminar()).rejects.toThrow("conexão caiu");
	});

	test("respeita o limite e devolve o que a OpenAI não atendeu", async () => {
		openai.situacao.falhas = [{ status: 500 }, { status: 500 }];
		expect(await abrirDitado(banco, ia, MAE, 1)).toEqual({
			ok: false,
			motivo: "falhou",
		});
		await acesso(1);
		expect(await abrirDitado(banco, ia, MAE, 1)).toEqual({
			ok: false,
			motivo: "limite",
		});
	});
});

test("só aceita áudio dos formatos que os celulares gravam", async () => {
	const ler = async (tipo: string, tamanho?: number) =>
		lerAudio(await audioDoCelular(tipo, tamanho)).name;
	expect(await ler("audio/webm;codecs=opus")).toBe("fala.webm");
	expect(await ler("audio/mp4")).toBe("fala.mp4");
	expect(await ler("audio/ogg; codecs=opus")).toBe("fala.ogg");
	await expect(ler("text/html")).rejects.toThrow();
	await expect(ler("audio/webm", 0)).rejects.toThrow();
	await expect(ler("audio/webm", 5 * 1024 * 1024)).rejects.toThrow();
	expect(() => lerAudio(new FormData())).toThrow();
	expect(() => lerAudio({ audio: "x" })).toThrow();
});

test("a fala continua o que já estava escrito", () => {
	expect(juntarFala("", "Quero verde.", 100)).toBe("Quero verde.");
	expect(juntarFala("Parede clara", "Quero verde.", 100)).toBe(
		"Parede clara. Quero verde.",
	);
	expect(juntarFala("Parede clara, ", "com verde.", 100)).toBe(
		"Parede clara, com verde.",
	);
	expect(juntarFala("Parede", "com muito verde", 10)).toHaveLength(10);
});
