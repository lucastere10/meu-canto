import { describe, expect, test } from "bun:test";
import { notFound } from "@tanstack/react-router";
import { DrizzleQueryError } from "drizzle-orm/errors";
import { registrarFuncao } from "../lib/observabilidade";
import {
	acompanharPedido,
	anotar,
	anotarErro,
	anotarFuncao,
	criarRegistrador,
	descreverErro,
	mascararEmail,
	medir,
} from "./registro.server";

function preparar(formato: "json" | "texto" = "json") {
	const linhas: string[] = [];
	const saida = criarRegistrador({
		formato,
		nivel: "debug",
		escrever: (linha) => linhas.push(linha),
	});
	return { saida, linhas, eventos: () => linhas.map((l) => JSON.parse(l)) };
}

const pedido = (caminho: string, opcoes?: RequestInit) =>
	new Request(`http://localhost:3000${caminho}`, opcoes);

const responder = (status: number) => ({
	response: new Response(null, { status }),
});

describe("linha de cada pedido", () => {
	test("junta função, usuário e tempo dos serviços", async () => {
		const { saida, eventos } = preparar();
		await acompanharPedido(
			pedido("/_serverFn/abc", {
				method: "POST",
				headers: {
					"x-sessao": "k3j2h1",
					traceparent: `00-${"a".repeat(32)}-${"b".repeat(16)}-01`,
				},
			}),
			async () => {
				anotarFuncao("confirmarEnvioFn");
				anotar({ usuario: "u1" });
				await medir("bucket", "conferir", async () => true, saida);
				await medir("bucket", "conferir", async () => true, saida);
				return responder(200);
			},
			saida,
		);
		expect(eventos()).toHaveLength(1);
		expect(eventos()[0]).toMatchObject({
			severity: "INFO",
			evento: "POST confirmarEnvioFn",
			status: 200,
			usuario: "u1",
			sessao: "k3j2h1",
			pedido: "a".repeat(32),
		});
		expect(eventos()[0].bucket).toMatch(/^2x\/\d+ms$/);
	});

	test("a gravidade acompanha o resultado", async () => {
		const { saida, eventos } = preparar();
		for (const [caminho, status] of [
			["/app", 200],
			["/api/auth/sign-in/email-otp", 400],
			["/app", 500],
			["/api/fotos/1/miniatura", 200],
			["/api/fotos/1/miniatura", 404],
		] as const) {
			await acompanharPedido(pedido(caminho), () => responder(status), saida);
		}
		expect(eventos().map((e) => e.severity)).toEqual([
			"INFO",
			"WARNING",
			"ERROR",
			"DEBUG",
			"WARNING",
		]);
	});

	test("erro capturado no caminho aparece, mesmo com resposta normal", async () => {
		const { saida, eventos } = preparar();
		await acompanharPedido(
			pedido("/app"),
			() => {
				anotarErro(new Error("banco fora do ar"));
				return responder(200);
			},
			saida,
		);
		expect(eventos()[0]).toMatchObject({
			severity: "ERROR",
			erro_tipo: "Error",
			message: "GET /app: banco fora do ar",
		});
		expect(eventos()[0].stack_trace).toContain("registro.test.ts");
	});

	test("navegador que desiste não vira erro", async () => {
		const { saida, eventos } = preparar();
		const desistir = acompanharPedido(
			pedido("/app"),
			() => Promise.reject(new DOMException("abortado", "AbortError")),
			saida,
		);
		expect(desistir).rejects.toThrow();
		await desistir.catch(() => {});
		expect(eventos()[0]).toMatchObject({
			severity: "INFO",
			status: "cancelado",
		});
	});

	test("falha em serviço externo é registrada mesmo se alguém a engolir", async () => {
		const { saida, eventos } = preparar();
		await acompanharPedido(
			pedido("/x"),
			async () => {
				await medir(
					"email",
					"enviar código",
					() => Promise.reject(new Error("Resend: domínio não verificado")),
					saida,
				).catch(() => {});
				return responder(200);
			},
			saida,
		);
		const [falha, final] = eventos();
		expect(falha).toMatchObject({
			evento: "email.falhou",
			severity: "ERROR",
			operacao: "enviar código",
		});
		expect(falha.pedido).toBe(final.pedido);
	});
});

describe("privacidade", () => {
	test("o navegador recebe o número do pedido, e não a consulta que falhou", async () => {
		const { saida, linhas } = preparar();
		const falhar = (erro: unknown) =>
			acompanharPedido(
				pedido("/_serverFn/listarEstilosFn"),
				async () => {
					await registrarFuncao.options.server?.({
						next: () => Promise.reject(erro),
						serverFnMeta: { name: "listarEstilosFn" },
					} as never);
					return responder(200);
				},
				saida,
			);
		const consulta = new Error('Failed query: select "id" from "estilos"');
		const recebido = await falhar(consulta).catch((erro) => erro);
		const { pedido: id, message } = JSON.parse(linhas[0]);
		expect(recebido.message).toBe(
			`Falha no servidor, pedido ${id.slice(0, 8)}`,
		);
		expect(message).toContain("Failed query");

		// Página que não existe continua sendo reconhecida como tal.
		const naoExiste = notFound();
		expect(await falhar(naoExiste).catch((erro) => erro)).toBe(naoExiste);
	});

	test("parâmetros de consulta, e-mails e assinaturas não aparecem", () => {
		const consulta = descreverErro(
			new DrizzleQueryError(
				'insert into "ambientes" values ($1)',
				["Quarto\nda Maria"],
				new Error("Key (email)=(mae@example.com) already exists"),
			),
		);
		expect(JSON.stringify(consulta)).not.toContain("Maria");
		expect(JSON.stringify(consulta)).not.toContain("mae@example.com");
		expect(consulta.mensagem).toContain("already exists");

		const envio = descreverErro(
			new Error("PUT https://neon.tech/fotos/a.jpg?X-Amz-Signature=segredo"),
		);
		expect(JSON.stringify(envio)).not.toContain("segredo");
	});

	test("e-mail aparece só o suficiente para reconhecer", () => {
		expect(mascararEmail("maria@example.com")).toBe("m***@example.com");
		expect(mascararEmail(undefined)).toBe("inválido");
	});

	test("texto de fora não consegue forjar uma linha", () => {
		const { saida, linhas } = preparar("texto");
		saida.aviso("celular", { mensagem: "ok\n20:00 ERRO falso\x1b[31m" });
		expect(linhas[0]).not.toContain("\n");
		expect(linhas[0]).not.toContain("falso\x1b");
	});
});
