CREATE TABLE "estilos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario_id" text NOT NULL,
	"nome" text NOT NULL,
	"descricao" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "mensagens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"ambiente_id" uuid NOT NULL,
	"foto_id" uuid,
	"pergunta" text NOT NULL,
	"resposta" text,
	"ideias" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'pendente' NOT NULL,
	"erro" text,
	"mes" text NOT NULL,
	"custo_microdolares" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "consumo_mensal" ADD COLUMN "mensagens" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "geracoes" ADD COLUMN "estilo" jsonb;--> statement-breakpoint
ALTER TABLE "estilos" ADD CONSTRAINT "estilos_usuario_id_user_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_ambiente_id_ambientes_id_fk" FOREIGN KEY ("ambiente_id") REFERENCES "public"."ambientes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mensagens" ADD CONSTRAINT "mensagens_foto_id_imagens_id_fk" FOREIGN KEY ("foto_id") REFERENCES "public"."imagens"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "estilos_usuario_id_idx" ON "estilos" USING btree ("usuario_id");--> statement-breakpoint
CREATE INDEX "mensagens_ambiente_id_idx" ON "mensagens" USING btree ("ambiente_id");