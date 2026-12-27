CREATE TABLE "cartas" (
	"id" serial PRIMARY KEY NOT NULL,
	"hotel_id" integer NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"menu_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cartas_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "permisos_edicion" (
	"hotel_id" integer NOT NULL,
	"tipo" text NOT NULL,
	"elemento_id" integer NOT NULL,
	CONSTRAINT "permisos_edicion_hotel_id_tipo_elemento_id_pk" PRIMARY KEY("hotel_id","tipo","elemento_id")
);
--> statement-breakpoint
ALTER TABLE "articulos" ADD COLUMN "origen_hotel_id" integer;--> statement-breakpoint
ALTER TABLE "hoteles" ADD COLUMN "max_usuarios" integer DEFAULT 3 NOT NULL;--> statement-breakpoint
ALTER TABLE "platos" ADD COLUMN "origen_hotel_id" integer;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "perfil" text DEFAULT 'cocina' NOT NULL;--> statement-breakpoint
ALTER TABLE "usuarios" ADD COLUMN "puede_invitar" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "cartas" ADD CONSTRAINT "cartas_hotel_id_hoteles_id_fk" FOREIGN KEY ("hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "permisos_edicion" ADD CONSTRAINT "permisos_edicion_hotel_id_hoteles_id_fk" FOREIGN KEY ("hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "articulos" ADD CONSTRAINT "articulos_origen_hotel_id_hoteles_id_fk" FOREIGN KEY ("origen_hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platos" ADD CONSTRAINT "platos_origen_hotel_id_hoteles_id_fk" FOREIGN KEY ("origen_hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE set null ON UPDATE no action;