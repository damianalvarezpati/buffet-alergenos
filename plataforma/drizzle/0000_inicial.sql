CREATE TABLE "articulos" (
	"id" serial PRIMARY KEY NOT NULL,
	"codigo" text,
	"ean" text,
	"nombre" text NOT NULL,
	"nombres" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"descripciones" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"marca" text,
	"proveedor" text,
	"ref_proveedor" text,
	"gramaje" numeric,
	"unidad" text DEFAULT 'g' NOT NULL,
	"formato" text,
	"vida_util_dias" integer,
	"conservacion" text,
	"ingredientes" text,
	"alergenos" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"carne_o_pescado" boolean DEFAULT false NOT NULL,
	"cerdo" boolean DEFAULT false NOT NULL,
	"otro_origen_animal" boolean DEFAULT false NOT NULL,
	"nutricion_por" text DEFAULT 'g100' NOT NULL,
	"nutricion" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"foto_url" text,
	"ficha_url" text,
	"categoria_id" integer,
	"verificado" boolean DEFAULT false NOT NULL,
	"verificado_por" text,
	"verificado_en" timestamp with time zone,
	"activo" boolean DEFAULT true NOT NULL,
	"extra" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"hotel_id" integer,
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cambios" (
	"id" serial PRIMARY KEY NOT NULL,
	"cuando" timestamp with time zone DEFAULT now() NOT NULL,
	"usuario_id" integer,
	"usuario_nombre" text NOT NULL,
	"hotel_id" integer,
	"entidad" text NOT NULL,
	"entidad_id" integer,
	"accion" text NOT NULL,
	"resumen" text NOT NULL,
	"detalle" jsonb
);
--> statement-breakpoint
CREATE TABLE "categorias" (
	"id" serial PRIMARY KEY NOT NULL,
	"clave" text NOT NULL,
	"nombres" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"icono" text DEFAULT '🍽️' NOT NULL,
	"orden" integer DEFAULT 100 NOT NULL,
	CONSTRAINT "categorias_clave_unique" UNIQUE("clave")
);
--> statement-breakpoint
CREATE TABLE "hotel_menus" (
	"hotel_id" integer NOT NULL,
	"menu_id" integer NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "hotel_menus_hotel_id_menu_id_pk" PRIMARY KEY("hotel_id","menu_id")
);
--> statement-breakpoint
CREATE TABLE "hotel_ocultos" (
	"hotel_id" integer NOT NULL,
	"menu_item_id" integer NOT NULL,
	CONSTRAINT "hotel_ocultos_hotel_id_menu_item_id_pk" PRIMARY KEY("hotel_id","menu_item_id")
);
--> statement-breakpoint
CREATE TABLE "hoteles" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"nombre" text NOT NULL,
	"ciudad" text,
	"logo_url" text,
	"textos" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"notas" text,
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "hoteles_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "menu_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"menu_id" integer NOT NULL,
	"articulo_id" integer,
	"plato_id" integer,
	"nombres" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"descripciones" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"categoria_id" integer,
	"racion_texto" text,
	"racion_cantidad" numeric,
	"racion_unidad" text,
	"orden" integer DEFAULT 0 NOT NULL,
	"activo" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "menus" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"hotel_id" integer,
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "plato_ingredientes" (
	"id" serial PRIMARY KEY NOT NULL,
	"plato_id" integer NOT NULL,
	"articulo_id" integer NOT NULL,
	"cantidad" numeric NOT NULL,
	"unidad" text DEFAULT 'g' NOT NULL,
	"orden" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "platos" (
	"id" serial PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"nombres" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"descripciones" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"foto_url" text,
	"categoria_id" integer,
	"notas" text,
	"activo" boolean DEFAULT true NOT NULL,
	"hotel_id" integer,
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "usuarios" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"nombre" text NOT NULL,
	"hash" text NOT NULL,
	"rol" text NOT NULL,
	"hotel_id" integer,
	"puede_verificar" boolean DEFAULT false NOT NULL,
	"activo" boolean DEFAULT true NOT NULL,
	"ultimo_acceso" timestamp with time zone,
	"creado" timestamp with time zone DEFAULT now() NOT NULL,
	"actualizado" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "articulos" ADD CONSTRAINT "articulos_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "articulos" ADD CONSTRAINT "articulos_hotel_id_hoteles_id_fk" FOREIGN KEY ("hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hotel_menus" ADD CONSTRAINT "hotel_menus_hotel_id_hoteles_id_fk" FOREIGN KEY ("hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hotel_menus" ADD CONSTRAINT "hotel_menus_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hotel_ocultos" ADD CONSTRAINT "hotel_ocultos_hotel_id_hoteles_id_fk" FOREIGN KEY ("hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hotel_ocultos" ADD CONSTRAINT "hotel_ocultos_menu_item_id_menu_items_id_fk" FOREIGN KEY ("menu_item_id") REFERENCES "public"."menu_items"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_menu_id_menus_id_fk" FOREIGN KEY ("menu_id") REFERENCES "public"."menus"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_articulo_id_articulos_id_fk" FOREIGN KEY ("articulo_id") REFERENCES "public"."articulos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_plato_id_platos_id_fk" FOREIGN KEY ("plato_id") REFERENCES "public"."platos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menu_items" ADD CONSTRAINT "menu_items_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "menus" ADD CONSTRAINT "menus_hotel_id_hoteles_id_fk" FOREIGN KEY ("hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plato_ingredientes" ADD CONSTRAINT "plato_ingredientes_plato_id_platos_id_fk" FOREIGN KEY ("plato_id") REFERENCES "public"."platos"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plato_ingredientes" ADD CONSTRAINT "plato_ingredientes_articulo_id_articulos_id_fk" FOREIGN KEY ("articulo_id") REFERENCES "public"."articulos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platos" ADD CONSTRAINT "platos_categoria_id_categorias_id_fk" FOREIGN KEY ("categoria_id") REFERENCES "public"."categorias"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "platos" ADD CONSTRAINT "platos_hotel_id_hoteles_id_fk" FOREIGN KEY ("hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "usuarios" ADD CONSTRAINT "usuarios_hotel_id_hoteles_id_fk" FOREIGN KEY ("hotel_id") REFERENCES "public"."hoteles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "articulos_ean" ON "articulos" USING btree ("ean");--> statement-breakpoint
CREATE INDEX "articulos_codigo" ON "articulos" USING btree ("codigo");--> statement-breakpoint
CREATE INDEX "articulos_hotel" ON "articulos" USING btree ("hotel_id");--> statement-breakpoint
CREATE INDEX "cambios_cuando" ON "cambios" USING btree ("cuando");--> statement-breakpoint
CREATE INDEX "cambios_entidad" ON "cambios" USING btree ("entidad","entidad_id");--> statement-breakpoint
CREATE INDEX "menu_items_menu" ON "menu_items" USING btree ("menu_id");--> statement-breakpoint
CREATE INDEX "plato_ing_plato" ON "plato_ingredientes" USING btree ("plato_id");--> statement-breakpoint
CREATE INDEX "plato_ing_articulo" ON "plato_ingredientes" USING btree ("articulo_id");--> statement-breakpoint
CREATE UNIQUE INDEX "usuarios_email" ON "usuarios" USING btree ("email");