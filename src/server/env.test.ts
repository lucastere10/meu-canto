import { describe, expect, test } from "bun:test";
import { lerEnv } from "./env.server";

const valido = {
	DATABASE_URL: "postgresql://usuario:senha@localhost:5432/banco",
	BETTER_AUTH_SECRET: "x".repeat(32),
	BETTER_AUTH_URL: "http://localhost:3000",
	EMAILS_AUTORIZADOS: " Mae@Example.com, eu@example.com ,",
	RESEND_API_KEY: "",
	EMAIL_REMETENTE: "",
};

describe("configuração", () => {
	test("limpa a lista de e-mails", () => {
		expect([...lerEnv(valido).EMAILS_AUTORIZADOS]).toEqual([
			"mae@example.com",
			"eu@example.com",
		]);
	});

	test("recusa lista vazia ou com e-mail inválido", () => {
		expect(() => lerEnv({ ...valido, EMAILS_AUTORIZADOS: " , " })).toThrow(
			"EMAILS_AUTORIZADOS",
		);
		expect(() => lerEnv({ ...valido, EMAILS_AUTORIZADOS: "mae" })).toThrow(
			"e-mail inválido",
		);
	});

	test("exige o Resend em produção", () => {
		expect(() => lerEnv({ ...valido, NODE_ENV: "production" })).toThrow(
			"RESEND_API_KEY",
		);
	});

	test("exige remetente quando há chave do Resend", () => {
		expect(() => lerEnv({ ...valido, RESEND_API_KEY: "re_teste" })).toThrow(
			"EMAIL_REMETENTE",
		);
	});
});
