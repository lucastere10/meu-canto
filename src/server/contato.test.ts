import { expect, test } from "bun:test";
import { criarReceptorDeContato } from "./contato.server";
import type { Contato } from "./email.server";
import { lerEnv } from "./env.server";

const MENSAGEM = {
	nome: "Ana",
	email: "ana@example.com",
	mensagem: "Gostei do projeto",
	site: "",
};

function preparar(falhar = false) {
	const enviados: Contato[] = [];
	const relogio = { agora: 0 };
	const receber = criarReceptorDeContato(
		async (contato) => {
			if (falhar) throw new Error("Resend fora do ar");
			enviados.push(contato);
		},
		() => relogio.agora,
	);
	return { enviados, relogio, receber };
}

test("a mensagem chega sem o campo da armadilha", async () => {
	const { enviados, receber } = preparar();
	expect(await receber(MENSAGEM)).toEqual({ ok: true });
	const { site: _, ...contato } = MENSAGEM;
	expect(enviados).toEqual([contato]);
});

test("o robô acha que deu certo, e nada é enviado", async () => {
	const { enviados, receber } = preparar();
	expect(await receber({ ...MENSAGEM, site: "http://spam" })).toEqual({
		ok: true,
	});
	expect(enviados).toEqual([]);
});

test("para depois de 20 por hora e volta na hora seguinte", async () => {
	const { enviados, relogio, receber } = preparar();
	const respostas = await Promise.all(
		Array.from({ length: 25 }, () => receber(MENSAGEM)),
	);
	expect(respostas.filter(({ ok }) => ok)).toHaveLength(20);
	expect(respostas.at(-1)).toEqual({ ok: false, motivo: "muitas" });
	relogio.agora += 60 * 60 * 1000;
	expect(await receber(MENSAGEM)).toEqual({ ok: true });
	expect(enviados).toHaveLength(21);
});

test("avisa quando o envio falha ou falta o e-mail de destino", async () => {
	expect(await preparar(true).receber(MENSAGEM)).toEqual({
		ok: false,
		motivo: "falhou",
	});
	expect(await criarReceptorDeContato(null)(MENSAGEM)).toEqual({
		ok: false,
		motivo: "indisponivel",
	});
});

test("contato e portfólio são opcionais, mas precisam ser válidos", () => {
	const base = {
		DATABASE_URL: "postgres://a:b@localhost/c",
		BETTER_AUTH_SECRET: "x".repeat(32),
		BETTER_AUTH_URL: "http://localhost:3000",
		EMAILS_AUTORIZADOS: "mae@example.com",
	};
	const vazio = { EMAIL_DE_CONTATO: "", ENDERECO_DO_PORTFOLIO: "" };
	expect(lerEnv({ ...base, ...vazio }).ENDERECO_DO_PORTFOLIO).toBeUndefined();
	expect(() =>
		lerEnv({ ...base, ENDERECO_DO_PORTFOLIO: "javascript:alert(1)" }),
	).toThrow("ENDERECO_DO_PORTFOLIO");
	expect(() => lerEnv({ ...base, EMAIL_DE_CONTATO: "ana" })).toThrow(
		"EMAIL_DE_CONTATO",
	);
});
