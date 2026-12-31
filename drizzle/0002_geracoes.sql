CREATE TABLE "consumo_mensal" (
	"usuario_id" text NOT NULL,
	"mes" text NOT NULL,
	"imagens" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "consumo_mensal_usuario_id_mes_pk" PRIMARY KEY("usuario_id","mes")
);
--> statement-breakpoint
CREATE TABLE "geracoes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"foto_id" uuid NOT NULL,
	"base_id" uuid,
	"pedido" text NOT NULL,
	"status" text DEFAULT 'pendente' NOT NULL,
	"erro" text,
	"opcoes" smallint NOT NULL,
	"mes" text NOT NULL,
	"custo_microdolares" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "imagens" ADD COLUMN "geracao_id" uuid;--> statement-breakpoint
ALTER TABLE "imagens" ADD COLUMN "favorita" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "consumo_mensal" ADD CONSTRAINT "consumo_mensal_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "geracoes" ADD CONSTRAINT "geracoes_foto_id_imagens_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."imagens"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "geracoes" ADD CONSTRAINT "geracoes_base_id_imagens_id_fk" FOREIGN KEY ("base_id") REFERENCES "public"."imagens"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "geracoes_foto_id_idx" ON "geracoes" USING btree ("foto_id");--> statement-breakpoint
ALTER TABLE "imagens" ADD CONSTRAINT "imagens_geracao_id_geracoes_id_fk" FOREIGN KEY ("geracao_id") REFERENCES "public"."geracoes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "imagens_geracao_id_idx" ON "imagens" USING btree ("geracao_id");