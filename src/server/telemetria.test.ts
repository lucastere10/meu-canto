import { describe, expect, test } from "bun:test";
import { nomeDaChamada, type Relato } from "../lib/telemetria";
import { criarRegistrador } from "./registro.server";
import { criarReceptorDeRelatos } from "./telemetria.server";

const AGORA = Date.parse("2026-12-29T20:00:00Z");

function preparar() {
	const eventos: Record<string, unknown>[] = [];
	const receber = criarReceptorDeRelatos(
		criarRegistrador({
			formato: "json",
			nivel: "debug",
			escrever: (linha) => eventos.push(JSON.parse(linha)),
		}),
		() => AGORA,
	);
	const enviar = (corpo: unknown) =>
		receber(
			new Request("http://localhost/api/telemetria", {
				method: "POST",
				headers: { "x-sessao": "k3j2h1" },
				body: typeof corpo === "string" ? corpo : JSON.stringify(corpo),
			}),
		);
	return { eventos, enviar };
}

const relato = (mudancas: Partial<Relato> = {}): Relato => ({
	evento: "chamada.nao_saiu",
	quando: new Date(AGORA - 90_000).toISOString(),
	pagina: "/app",
	online: false,
	alvo: "iniciarEnvioFn",
	...mudancas,
});

describe("relatos do celular", () => {
	test("viram linhas ligadas à visita, com o atraso", async () => {
		const { eventos, enviar } = preparar();
		expect(
			await enviar([relato(), relato({ evento: "envio.concluido", kb: 347 })]),
		).toBe(204);
		expect(eventos[0]).toMatchObject({
			severity: "WARNING",
			evento: "celular chamada.nao_saiu",
			alvo: "iniciarEnvioFn",
			sessao: "k3j2h1",
			atraso_s: 90,
			sem_internet: true,
		});
		expect(eventos[1]).toMatchObject({ severity: "INFO", kb: 347 });
	});

	test("recusa conteúdo desconhecido ou grande demais", async () => {
		const { eventos, enviar } = preparar();
		expect(await enviar("não é json")).toBe(400);
		expect(await enviar([{ evento: "inventado" }])).toBe(400);
		expect(await enviar("x".repeat(40_000))).toBe(413);
		expect(eventos).toHaveLength(0);
	});

	test("limita a quantidade por minuto", async () => {
		const { eventos, enviar } = preparar();
		const lote = Array.from({ length: 30 }, () => relato());
		const respostas = [];
		for (let i = 0; i < 5; i++) respostas.push(await enviar(lote));
		expect(respostas).toEqual([204, 204, 204, 204, 429]);
		expect(eventos).toHaveLength(120);
	});
});

test("o nome da função é legível em desenvolvimento e em produção", () => {
	const id = Buffer.from(
		JSON.stringify({
			file: "/src/lib/ambientes.ts",
			export: "iniciarEnvioFn_createServerFn_handler",
		}),
	).toString("base64url");
	expect(nomeDaChamada(`/_serverFn/${id}`)).toBe("iniciarEnvioFn");
	expect(nomeDaChamada("/_serverFn/iniciarEnvioFn")).toBe("iniciarEnvioFn");
	expect(nomeDaChamada("/api/auth/sign-out")).toBe("/api/auth/sign-out");
});
