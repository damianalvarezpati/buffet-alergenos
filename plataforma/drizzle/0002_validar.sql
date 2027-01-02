CREATE TABLE "validaciones" (
	"id" integer PRIMARY KEY NOT NULL,
	"datos" jsonb NOT NULL,
	"respuesta" text,
	"motivos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"por" text,
	"cuando" timestamp with time zone,
	"recogida" boolean DEFAULT false NOT NULL,
	"creado" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "validaciones_respuesta" ON "validaciones" USING btree ("respuesta","recogida");