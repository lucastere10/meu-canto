import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { emailOTP } from "better-auth/plugins";
import { obterBanco } from "./db/conexao.server";
import * as esquema from "./db/esquema.server";
import { enviarCodigo } from "./email.server";
import { type Env, obterEnv } from "./env.server";
import { anotar, mascararEmail, registrar } from "./registro.server";

const ROTA_ENVIAR_CODIGO = "/email-otp/send-verification-otp";
const ROTA_ENTRAR = "/sign-in/email-otp";

const DIA = 60 * 60 * 24;
export const VALIDADE_DO_CODIGO_EM_MINUTOS = 10;

type Opcoes = {
	banco: Parameters<typeof drizzleAdapter>[0];
	segredo: string;
	url: string;
	outrasOrigens?: string[];
	emailsAutorizados: ReadonlySet<string>;
	enviarCodigo: (email: string, codigo: string) => Promise<void>;
};

export function criarAuth(opcoes: Opcoes) {
	const podeEntrar = (email: unknown) =>
		typeof email === "string" &&
		opcoes.emailsAutorizados.has(email.trim().toLowerCase());

	return betterAuth({
		appName: "Meu Canto",
		baseURL: opcoes.url,
		trustedOrigins: opcoes.outrasOrigens,
		secret: opcoes.segredo,
		telemetry: { enabled: false },
		logger: {
			log: (nivel, mensagem, ...resto) => {
				const erro = resto.find((item) => item instanceof Error);
				if (nivel === "error") registrar.erro(`login: ${mensagem}`, {}, erro);
				else registrar.aviso(`login: ${mensagem}`, {}, erro);
			},
		},
		database: drizzleAdapter(opcoes.banco, {
			provider: "pg",
			schema: esquema,
		}),
		session: {
			expiresIn: 90 * DIA,
			updateAge: DIA,
			// Evita uma consulta ao banco a cada tela aberta.
			cookieCache: { enabled: true, maxAge: 5 * 60 },
		},
		// O app só usa o código para entrar. As outras rotas do plugin ficam fechadas.
		disabledPaths: [
			"/email-otp/check-verification-otp",
			"/email-otp/verify-email",
			"/email-otp/request-password-reset",
			"/email-otp/reset-password",
			"/email-otp/request-email-change",
			"/email-otp/change-email",
			"/forget-password/email-otp",
		],
		hooks: {
			before: createAuthMiddleware(async (ctx) => {
				if (ctx.path === ROTA_ENVIAR_CODIGO) {
					// Responde como se tivesse enviado, para não revelar quem tem acesso.
					if (!podeEntrar(ctx.body?.email) || ctx.body?.type !== "sign-in") {
						registrar.aviso("login.sem_acesso", {
							email: mascararEmail(ctx.body?.email),
							motivo: "fora de EMAILS_AUTORIZADOS",
						});
						return ctx.json({ success: true });
					}
				}
				if (ctx.path === ROTA_ENTRAR && !podeEntrar(ctx.body?.email)) {
					throw new APIError("BAD_REQUEST", {
						code: "INVALID_OTP",
						message: "Invalid OTP",
					});
				}
			}),
		},
		databaseHooks: {
			user: {
				create: {
					// Última barreira, caso uma nova forma de cadastro seja ligada um dia.
					before: async (usuario) => podeEntrar(usuario.email),
				},
			},
		},
		plugins: [
			emailOTP({
				otpLength: 6,
				expiresIn: VALIDADE_DO_CODIGO_EM_MINUTOS * 60,
				allowedAttempts: 5,
				storeOTP: "hashed",
				sendVerificationOTP: ({ email, otp }) =>
					opcoes.enviarCodigo(email, otp),
			}),
		],
	});
}

export type Auth = ReturnType<typeof criarAuth>;

// Em desenvolvimento, o .env costuma ter o endereço deste computador na rede, para
// abrir o app no celular. O localhost precisa valer ao mesmo tempo.
export function origensDeDesenvolvimento(
	env: Pick<Env, "NODE_ENV" | "BETTER_AUTH_URL">,
) {
	if (env.NODE_ENV === "production") return [];
	const local = new URL(env.BETTER_AUTH_URL);
	local.hostname = "localhost";
	return [local.origin];
}

let auth: Auth | undefined;

export function obterAuth(): Auth {
	if (!auth) {
		const env = obterEnv();
		auth = criarAuth({
			banco: obterBanco(),
			segredo: env.BETTER_AUTH_SECRET,
			url: env.BETTER_AUTH_URL,
			outrasOrigens: origensDeDesenvolvimento(env),
			emailsAutorizados: env.EMAILS_AUTORIZADOS,
			enviarCodigo: (email, codigo) =>
				enviarCodigo(env, email, codigo, VALIDADE_DO_CODIGO_EM_MINUTOS),
		});
	}
	return auth;
}

// A lista é conferida aqui também: tirar um e-mail dela corta o acesso
// mesmo de quem já tem uma sessão aberta.
export async function lerUsuario(
	auth: Auth,
	emailsAutorizados: ReadonlySet<string>,
	cabecalhos: Headers,
	repassarCookies: (cookies: string[]) => void,
) {
	const { response: sessao, headers } = await auth.api.getSession({
		headers: cabecalhos,
		returnHeaders: true,
	});
	// A biblioteca renova o cache e a validade da sessão por cookies. Fora das
	// rotas dela, quem chama precisa entregá-los ao navegador.
	const renovados = headers.getSetCookie();
	if (renovados.length > 0) repassarCookies(renovados);

	if (!sessao || !emailsAutorizados.has(sessao.user.email.toLowerCase())) {
		return null;
	}
	return { id: sessao.user.id, email: sessao.user.email };
}

// A resposta de erro traz um código que explica a recusa, como INVALID_OTP.
export async function atenderAuth(request: Request) {
	const resposta = await obterAuth().handler(request);
	if (resposta.status >= 400) {
		const corpo = await resposta
			.clone()
			.json()
			.catch(() => null);
		anotar({ motivo: corpo?.code });
	}
	return resposta;
}
