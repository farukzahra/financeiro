CREATE TABLE IF NOT EXISTS "credit_card_transaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"card_id" uuid NOT NULL,
	"import_id" uuid,
	"chave" text NOT NULL,
	"data" date NOT NULL,
	"titulo" text NOT NULL,
	"detalhe" text DEFAULT '' NOT NULL,
	"parcela" text,
	"tipo" text DEFAULT 'Compra' NOT NULL,
	"valor" numeric(14, 2) NOT NULL,
	"chave_normalizada" text NOT NULL,
	"categoria_id" uuid NOT NULL,
	"category_rule_id" uuid,
	"regra_aplicada" text NOT NULL,
	"importado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"observacao" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "credit_card" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"nome" text NOT NULL,
	"fechamento_dia" integer,
	"vencimento_dia" integer,
	"limite" numeric(14, 2),
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "import" ADD COLUMN "kind" text DEFAULT 'account' NOT NULL;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "credit_card_transaction" ADD CONSTRAINT "credit_card_transaction_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "credit_card_transaction" ADD CONSTRAINT "credit_card_transaction_card_id_credit_card_id_fk" FOREIGN KEY ("card_id") REFERENCES "public"."credit_card"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "credit_card_transaction" ADD CONSTRAINT "credit_card_transaction_import_id_import_id_fk" FOREIGN KEY ("import_id") REFERENCES "public"."import"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "credit_card_transaction" ADD CONSTRAINT "credit_card_transaction_categoria_id_category_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."category"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "credit_card_transaction" ADD CONSTRAINT "credit_card_transaction_category_rule_id_category_rule_id_fk" FOREIGN KEY ("category_rule_id") REFERENCES "public"."category_rule"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "credit_card" ADD CONSTRAINT "credit_card_user_id_app_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."app_user"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idx_cc_tx_user_card_chave_unique" ON "credit_card_transaction" USING btree ("user_id","card_id","chave");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_cc_tx_user_data" ON "credit_card_transaction" USING btree ("user_id","data");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_cc_tx_user_cat" ON "credit_card_transaction" USING btree ("user_id","categoria_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idx_credit_card_user_nome_unique" ON "credit_card" USING btree ("user_id","nome");