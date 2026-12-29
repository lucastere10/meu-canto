import {
	boolean,
	index,
	integer,
	pgTable,
	smallint,
	text,
	timestamp,
	uniqueIndex,
	uuid,
} from "drizzle-orm/pg-core";

// Tabelas do Better Auth. Os nomes das propriedades são os que a biblioteca espera.

const criadoEm = () =>
	timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

const atualizadoEm = () =>
	timestamp("updated_at", { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date());

export const user = pgTable("user", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	email: text("email").notNull().unique(),
	emailVerified: boolean("email_verified").notNull().default(false),
	image: text("image"),
	createdAt: criadoEm(),
	updatedAt: atualizadoEm(),
});

export const session = pgTable(
	"session",
	{
		id: text("id").primaryKey(),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		token: text("token").notNull(),
		ipAddress: text("ip_address"),
		userAgent: text("user_agent"),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		createdAt: criadoEm(),
		updatedAt: atualizadoEm(),
	},
	(tabela) => [
		uniqueIndex("session_token_idx").on(tabela.token),
		index("session_user_id_idx").on(tabela.userId),
	],
);

export const account = pgTable(
	"account",
	{
		id: text("id").primaryKey(),
		accountId: text("account_id").notNull(),
		providerId: text("provider_id").notNull(),
		userId: text("user_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		accessToken: text("access_token"),
		refreshToken: text("refresh_token"),
		idToken: text("id_token"),
		accessTokenExpiresAt: timestamp("access_token_expires_at", {
			withTimezone: true,
		}),
		refreshTokenExpiresAt: timestamp("refresh_token_expires_at", {
			withTimezone: true,
		}),
		scope: text("scope"),
		password: text("password"),
		createdAt: criadoEm(),
		updatedAt: atualizadoEm(),
	},
	(tabela) => [index("account_user_id_idx").on(tabela.userId)],
);

export const verification = pgTable(
	"verification",
	{
		id: text("id").primaryKey(),
		identifier: text("identifier").notNull(),
		value: text("value").notNull(),
		expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
		createdAt: criadoEm(),
		updatedAt: atualizadoEm(),
	},
	(tabela) => [index("verification_identifier_idx").on(tabela.identifier)],
);

// Tabelas do app.

export const ambientes = pgTable(
	"ambientes",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		usuarioId: text("usuario_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		nome: text("nome").notNull(),
		// Número do padrão visual que identifica o ambiente nas telas.
		padrao: smallint("padrao").notNull(),
		criadoEm: criadoEm(),
		atualizadoEm: atualizadoEm(),
	},
	(tabela) => [index("ambientes_usuario_id_idx").on(tabela.usuarioId)],
);

export const imagens = pgTable(
	"imagens",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		ambienteId: uuid("ambiente_id")
			.notNull()
			.references(() => ambientes.id, { onDelete: "cascade" }),
		largura: integer("largura").notNull(),
		altura: integer("altura").notNull(),
		// Vazio até o servidor confirmar que o arquivo chegou ao bucket.
		enviadaEm: timestamp("enviada_em", { withTimezone: true }),
		criadoEm: criadoEm(),
	},
	(tabela) => [index("imagens_ambiente_id_idx").on(tabela.ambienteId)],
);
