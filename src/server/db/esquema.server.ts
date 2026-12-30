import {
	type AnyPgColumn,
	boolean,
	index,
	integer,
	jsonb,
	pgTable,
	primaryKey,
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
		// Vazio nas fotos tiradas pela pessoa; preenchido nas versões criadas pela IA.
		geracaoId: uuid("geracao_id").references((): AnyPgColumn => geracoes.id, {
			onDelete: "cascade",
		}),
		favorita: boolean("favorita").notNull().default(false),
		criadoEm: criadoEm(),
	},
	(tabela) => [
		index("imagens_ambiente_id_idx").on(tabela.ambienteId),
		index("imagens_geracao_id_idx").on(tabela.geracaoId),
	],
);

export const geracoes = pgTable(
	"geracoes",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		// A foto original do cômodo, mesmo quando o pedido ajusta uma versão.
		fotoId: uuid("foto_id")
			.notNull()
			.references(() => imagens.id, { onDelete: "cascade" }),
		// A imagem que o pedido quer mudar: a original ou uma versão.
		baseId: uuid("base_id").references(() => imagens.id, {
			onDelete: "set null",
		}),
		pedido: text("pedido").notNull(),
		// O que as telas mostram quando o pedido junta várias ideias da conversa.
		resumo: text("resumo"),
		status: text("status", {
			enum: ["pendente", "gerando", "pronta", "erro"],
		})
			.notNull()
			.default("pendente"),
		erro: text("erro", {
			enum: ["recusado", "indisponivel", "demorou", "falhou"],
		}),
		opcoes: smallint("opcoes").notNull(),
		// Cópia do estilo usado, para o pedido não mudar se ele for editado.
		estilo: jsonb("estilo").$type<{ nome: string; descricao: string }>(),
		// Mês em que as imagens foram descontadas do limite, como "2026-12".
		mes: text("mes").notNull(),
		custoMicrodolares: integer("custo_microdolares"),
		criadoEm: criadoEm(),
		// Muda a cada troca de status; é por aqui que se percebe um pedido parado.
		atualizadoEm: atualizadoEm(),
	},
	(tabela) => [index("geracoes_foto_id_idx").on(tabela.fotoId)],
);

// Fica separado das gerações para que excluir uma foto não devolva o limite.
export const consumoMensal = pgTable(
	"consumo_mensal",
	{
		usuarioId: text("usuario_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		mes: text("mes").notNull(),
		imagens: integer("imagens").notNull().default(0),
		mensagens: integer("mensagens").notNull().default(0),
		ditados: integer("ditados").notNull().default(0),
	},
	(tabela) => [primaryKey({ columns: [tabela.usuarioId, tabela.mes] })],
);

// Cada linha é uma pergunta com a sua resposta.
export const mensagens = pgTable(
	"mensagens",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		ambienteId: uuid("ambiente_id")
			.notNull()
			.references(() => ambientes.id, { onDelete: "cascade" }),
		// A foto que a IA estava vendo.
		fotoId: uuid("foto_id").references(() => imagens.id, {
			onDelete: "set null",
		}),
		pergunta: text("pergunta").notNull(),
		resposta: text("resposta"),
		ideias: jsonb("ideias")
			.$type<{ titulo: string; pedido: string }[]>()
			.notNull()
			.default([]),
		status: text("status", { enum: ["pendente", "pronta", "erro"] })
			.notNull()
			.default("pendente"),
		erro: text("erro", {
			enum: ["recusado", "indisponivel", "demorou", "falhou"],
		}),
		mes: text("mes").notNull(),
		custoMicrodolares: integer("custo_microdolares"),
		criadoEm: criadoEm(),
		atualizadoEm: atualizadoEm(),
	},
	(tabela) => [index("mensagens_ambiente_id_idx").on(tabela.ambienteId)],
);

export const estilos = pgTable(
	"estilos",
	{
		id: uuid("id").primaryKey().defaultRandom(),
		usuarioId: text("usuario_id")
			.notNull()
			.references(() => user.id, { onDelete: "cascade" }),
		nome: text("nome").notNull(),
		descricao: text("descricao").notNull(),
		criadoEm: criadoEm(),
		atualizadoEm: atualizadoEm(),
	},
	(tabela) => [index("estilos_usuario_id_idx").on(tabela.usuarioId)],
);
