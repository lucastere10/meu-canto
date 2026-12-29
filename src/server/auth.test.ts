import { beforeEach, describe, expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { type Auth, criarAuth, lerUsuario } from "./auth.server";
import * as esquema from "./db/esquema.server";

const URL_BASE = "http://localhost:3000";
const MAE = "mae@example.com";
const ESTRANHO = "estranho@example.com";

const pglite = new PGlite();
const banco = drizzle(pglite, { schema: esquema });
await migrate(banco, { migrationsFolder: "drizzle" });

let auth: Auth;
let enviados: { email: string; codigo: string }[];
const autorizados = new Set([MAE]);

beforeEach(async () => {
	await banco.delete(esquema.user);
	await banco.delete(esquema.verification);
	enviados = [];
	auth = criarAuth({
		banco,
		segredo: "segredo-de-teste-com-mais-de-32-caracteres",
		url: URL_BASE,
		emailsAutorizados: autorizados,
		enviarCodigo: async (email, codigo) => {
			enviados.push({ email, codigo });
		},
	});
});

function chamar(rota: string, corpo: unknown) {
	return auth.handler(
		new Request(`${URL_BASE}/api/auth${rota}`, {
			method: "POST",
			headers: { "content-type": "application/json", origin: URL_BASE },
			body: JSON.stringify(corpo),
		}),
	);
}

const pedirCodigo = (email: string, type = "sign-in") =>
	chamar("/email-otp/send-verification-otp", { email, type });

const entrar = (email: string, otp: string) =>
	chamar("/sign-in/email-otp", { email, otp });

function cabecalhosDaSessao(resposta: Response) {
	const cookie = resposta.headers
		.getSetCookie()
		.map((linha) => linha.split(";")[0])
		.join("; ");
	return new Headers({ cookie });
}

describe("login por código", () => {
	test("e-mail autorizado recebe 6 dígitos e entra", async () => {
		expect((await pedirCodigo(MAE)).status).toBe(200);
		expect(enviados).toHaveLength(1);
		expect(enviados[0].codigo).toMatch(/^\d{6}$/);

		const resposta = await entrar(MAE, enviados[0].codigo);
		expect(resposta.status).toBe(200);

		const usuario = await lerUsuario(
			auth,
			autorizados,
			cabecalhosDaSessao(resposta),
		);
		expect(usuario?.email).toBe(MAE);
	});

	test("maiúsculas no e-mail não atrapalham", async () => {
		await pedirCodigo("Mae@Example.com");
		expect(enviados).toHaveLength(1);
		expect((await entrar("MAE@example.com", enviados[0].codigo)).status).toBe(
			200,
		);
	});

	test("e-mail fora da lista recebe a mesma resposta, sem envio nem registro", async () => {
		const autorizada = await pedirCodigo(MAE);
		const recusada = await pedirCodigo(ESTRANHO);

		expect(recusada.status).toBe(autorizada.status);
		expect(await recusada.json()).toEqual(await autorizada.json());
		expect(enviados.map((envio) => envio.email)).toEqual([MAE]);
		expect(await banco.select().from(esquema.verification)).toHaveLength(1);

		expect((await entrar(ESTRANHO, "123456")).status).toBe(400);
		expect(await banco.select().from(esquema.user)).toHaveLength(0);
	});

	test("código errado não entra e o código certo só vale uma vez", async () => {
		await pedirCodigo(MAE);
		const { codigo } = enviados[0];
		const errado = codigo === "000000" ? "111111" : "000000";

		expect((await entrar(MAE, errado)).status).toBe(400);
		expect((await entrar(MAE, codigo)).status).toBe(200);
		expect((await entrar(MAE, codigo)).status).toBe(400);
	});

	test("tentativas demais invalidam o código", async () => {
		await pedirCodigo(MAE);
		const { codigo } = enviados[0];
		const errado = codigo === "000000" ? "111111" : "000000";

		for (let i = 0; i < 6; i++) await entrar(MAE, errado);
		expect((await entrar(MAE, codigo)).ok).toBe(false);
	});

	test("o código não fica legível no banco", async () => {
		await pedirCodigo(MAE);
		const [registro] = await banco.select().from(esquema.verification);
		expect(registro.value).not.toContain(enviados[0].codigo);
	});

	test("tirar o e-mail da lista corta uma sessão aberta", async () => {
		await pedirCodigo(MAE);
		const resposta = await entrar(MAE, enviados[0].codigo);
		const cabecalhos = cabecalhosDaSessao(resposta);
		expect(await lerUsuario(auth, new Set([ESTRANHO]), cabecalhos)).toBeNull();
	});

	test("outros usos do código e cadastro com senha ficam fechados", async () => {
		await pedirCodigo(MAE, "forget-password");
		expect(enviados).toHaveLength(0);
		const cadastro = await chamar("/sign-up/email", {
			email: MAE,
			password: "uma-senha-longa",
			name: "Mãe",
		});
		expect(cadastro.ok).toBe(false);
	});
});
