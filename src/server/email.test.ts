import { afterEach, beforeEach, expect, spyOn, test } from "bun:test";
import { enviarCodigo } from "./email.server";

const COM_CHAVE = {
	RESEND_API_KEY: "re_teste",
	EMAIL_REMETENTE: "Meu Canto <ola@example.com>",
};

let rede: ReturnType<typeof spyOn<typeof globalThis, "fetch">>;
let terminal: ReturnType<typeof spyOn<Console, "info">>;

beforeEach(() => {
	rede = spyOn(globalThis, "fetch").mockImplementation((() =>
		Promise.resolve(Response.json({ id: "1" }))) as unknown as typeof fetch);
	terminal = spyOn(console, "info").mockImplementation(() => {});
});

// Os outros arquivos de teste usam a rede de verdade.
afterEach(() => {
	rede.mockRestore();
	terminal.mockRestore();
});

test("em desenvolvimento, o código sai no terminal e não por e-mail", async () => {
	const env = { ...COM_CHAVE, NODE_ENV: "development" };
	await enviarCodigo(env, "mae@example.com", "123456", 10);
	expect(rede).not.toHaveBeenCalled();
	expect(terminal.mock.calls.join()).toContain("Código de acesso: 123456");
});

test("em produção, o código vai pelo Resend e não aparece no terminal", async () => {
	const env = { ...COM_CHAVE, NODE_ENV: "production" };
	await enviarCodigo(env, "mae@example.com", "123456", 10);
	expect(rede).toHaveBeenCalledTimes(1);
	expect(terminal.mock.calls.join()).not.toContain("123456");
});

test("em produção, sem configuração, o envio falha", async () => {
	const env = {
		NODE_ENV: "production",
		RESEND_API_KEY: undefined,
		EMAIL_REMETENTE: undefined,
	};
	await expect(
		enviarCodigo(env, "mae@example.com", "123456", 10),
	).rejects.toThrow("sem configuração");
});
