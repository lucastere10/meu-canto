import { beforeEach, describe, expect, test } from "bun:test";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import {
	type Auth,
	criarAuth,
	lerUsuario,
	origensDeDesenvolvimento,
} from "./auth.server";
import * as esquema from "./db/esquema.server";

const URL_BASE = "http://localhost:3000";
const MAE = "mae@example.com";
const ESTRANHO = "estranho@example.com";

const pglite = new PGlite();
let consultas = 0;
const banco = drizzle(pglite, {
	schema: esquema,
	logger: {
		logQuery: () => {
			consultas++;
		},
	},
});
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

const cookiesDe = (linhas: string[]) =>
	new Map(
		linhas.map((linha) => {
			const [par] = linha.split(";");
			const corte = par.indexOf("=");
			return [par.slice(0, corte), par.slice(corte + 1)];
		}),
	);

const emCabecalho = (cookies: Map<string, string>) =>
	new Headers({
		cookie: [...cookies].map(([nome, valor]) => `${nome}=${valor}`).join("; "),
	});

const cabecalhosDaSessao = (resposta: Response) =>
	emCabecalho(cookiesDe(resposta.headers.getSetCookie()));

const ignorar = () => {};

describe("endereço de onde vem o pedido", () => {
	const NA_REDE = "http://192.168.1.2:3000";

	// A biblioteca não confere a origem dos pedidos em testes. Aqui a pergunta vai
	// direto para quem decide.
	async function aceita(NODE_ENV: string, origem: string) {
		const { $context } = criarAuth({
			banco,
			segredo: "segredo-de-teste-com-mais-de-32-caracteres",
			url: NA_REDE,
			outrasOrigens: origensDeDesenvolvimento({
				NODE_ENV,
				BETTER_AUTH_URL: NA_REDE,
			}),
			emailsAutorizados: autorizados,
			enviarCodigo: async () => {},
		});
		return (await $context).isTrustedOrigin(origem);
	}

	test("em desenvolvimento, vale o da rede e o localhost", async () => {
		expect(await aceita("development", NA_REDE)).toBe(true);
		expect(await aceita("development", URL_BASE)).toBe(true);
		expect(await aceita("development", "http://outro.com")).toBe(false);
	});

	test("em produção, só vale o endereço do app", async () => {
		expect(await aceita("production", NA_REDE)).toBe(true);
		expect(await aceita("production", URL_BASE)).toBe(false);
	});
});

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
			ignorar,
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
		expect(
			await lerUsuario(auth, new Set([ESTRANHO]), cabecalhos, ignorar),
		).toBeNull();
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

describe("renovação da sessão", () => {
	const CACHE = "better-auth.session_data";
	const SESSAO = "better-auth.session_token";
	const DIA = 24 * 60 * 60 * 1000;

	async function entrarEGuardarCookies() {
		await pedirCodigo(MAE);
		const resposta = await entrar(MAE, enviados[0].codigo);
		return cookiesDe(resposta.headers.getSetCookie());
	}

	// Faz o papel do navegador: envia os cookies e guarda os que voltarem.
	async function abrirTela(navegador: Map<string, string>) {
		consultas = 0;
		const recebidos: string[] = [];
		const usuario = await lerUsuario(
			auth,
			autorizados,
			emCabecalho(navegador),
			(cookies) => recebidos.push(...cookies),
		);
		for (const [nome, valor] of cookiesDe(recebidos))
			navegador.set(nome, valor);
		return { email: usuario?.email, recebidos, consultas };
	}

	test("cache vencido é renovado, e as próximas telas não vão ao banco", async () => {
		const navegador = await entrarEGuardarCookies();
		expect((await abrirTela(navegador)).consultas).toBe(0);

		// O navegador descarta o cookie do cache depois de 5 minutos.
		navegador.delete(CACHE);
		const primeira = await abrirTela(navegador);
		expect(primeira.consultas).toBeGreaterThan(0);
		expect(navegador.has(CACHE)).toBe(true);

		expect(await abrirTela(navegador)).toEqual({
			email: MAE,
			recebidos: [],
			consultas: 0,
		});
	});

	test("usar o app empurra a validade para mais 90 dias", async () => {
		const navegador = await entrarEGuardarCookies();
		navegador.delete(CACHE);
		// Como se o login tivesse sido feito há 10 dias.
		await banco.update(esquema.session).set({
			expiresAt: new Date(Date.now() + 80 * DIA),
			updatedAt: new Date(Date.now() - 10 * DIA),
		});

		const { recebidos } = await abrirTela(navegador);
		const cookie = recebidos.find((linha) => linha.startsWith(`${SESSAO}=`));
		const validade = Number(cookie?.match(/Max-Age=(\d+)/i)?.[1]) * 1000;
		expect(validade).toBeGreaterThan(89 * DIA);

		const [sessao] = await banco.select().from(esquema.session);
		expect(sessao.expiresAt.getTime()).toBeGreaterThan(Date.now() + 89 * DIA);
	});
});
