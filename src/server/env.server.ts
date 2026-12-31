import { z } from "zod";

const listaDeEmails = z.string().transform((texto, ctx) => {
	const emails = texto
		.split(",")
		.map((email) => email.trim().toLowerCase())
		.filter(Boolean);

	if (emails.length === 0) {
		ctx.addIssue({ code: "custom", message: "informe ao menos um e-mail" });
	}
	for (const email of emails) {
		if (!z.email().safeParse(email).success) {
			ctx.addIssue({ code: "custom", message: `e-mail inválido: ${email}` });
		}
	}
	return new Set(emails);
});

// Uma linha "CHAVE=" no .env chega aqui como texto vazio.
const opcional = z
	.string()
	.trim()
	.optional()
	.transform((valor) => valor || undefined);

const esquema = z
	.object({
		NODE_ENV: z.string().default("development"),
		DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
		BETTER_AUTH_SECRET: z.string().min(32, "use pelo menos 32 caracteres"),
		BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }),
		EMAILS_AUTORIZADOS: listaDeEmails,
		RESEND_API_KEY: opcional,
		EMAIL_REMETENTE: opcional,
		// Só no Google Cloud. Sem ela, as imagens são criadas no próprio processo.
		FILA_DE_GERACOES: opcional.pipe(
			z
				.string()
				.regex(/^projects\/[^/]+\/locations\/[^/]+\/queues\/[^/]+$/)
				.optional(),
		),
		EMAIL_DE_CONTATO: opcional.pipe(z.email().optional()),
		ENDERECO_DO_PORTFOLIO: opcional.pipe(
			z.url({ protocol: /^https?$/ }).optional(),
		),
	})
	.superRefine((env, ctx) => {
		const temChave = Boolean(env.RESEND_API_KEY);
		if (env.NODE_ENV === "production" && !temChave) {
			ctx.addIssue({
				code: "custom",
				path: ["RESEND_API_KEY"],
				message: "obrigatória em produção",
			});
		}
		if (env.NODE_ENV === "production" && !env.FILA_DE_GERACOES) {
			ctx.addIssue({
				code: "custom",
				path: ["FILA_DE_GERACOES"],
				message: "obrigatória em produção",
			});
		}
		if (temChave && !env.EMAIL_REMETENTE) {
			ctx.addIssue({
				code: "custom",
				path: ["EMAIL_REMETENTE"],
				message: "obrigatório quando há RESEND_API_KEY",
			});
		}
	});

export type Env = z.output<typeof esquema>;

export function lerEnv(origem: Record<string, string | undefined>): Env {
	const resultado = esquema.safeParse(origem);
	if (resultado.success) return resultado.data;

	const problemas = resultado.error.issues
		.map((issue) => `- ${issue.path.join(".")}: ${issue.message}`)
		.join("\n");
	throw new Error(
		`Configuração inválida. Confira o .env com base no .env.example:\n${problemas}`,
	);
}

let env: Env | undefined;

// Lido no primeiro uso, para que as páginas públicas funcionem sem banco.
export function obterEnv(): Env {
	env ??= lerEnv(process.env);
	return env;
}
