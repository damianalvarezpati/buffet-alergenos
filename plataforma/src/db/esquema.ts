// Esquema de la base de datos de la plataforma de alérgenos.
//
//   ARTÍCULOS (ingredientes: todo lo que se compra)
//      └─ PLATOS (recetas hechas con varios artículos)
//   MENÚS (paquetes: agrupan artículos y platos, con nombre visible y ración)
//   HOTELES (cada uno con su QR: recibe menús + sus extras propios)
//
// Un artículo, plato o menú con hotel_id es PROPIO de ese hotel (sus extras);
// sin hotel_id es del catálogo central y lo gestiona el administrador.

import {
  boolean, index, integer, jsonb, numeric, pgTable, primaryKey, serial, text, timestamp, uniqueIndex,
} from "drizzle-orm/pg-core";
import type { BaseNutricion, MapaAlergenos, Nutricion, Textos, Unidad } from "@/lib/constantes";
import type { ProductoPorValidar } from "@/lib/validar";

const marcas = {
  creado: timestamp("creado", { withTimezone: true }).defaultNow().notNull(),
  actualizado: timestamp("actualizado", { withTimezone: true }).defaultNow().notNull(),
};

/** Categorías de la carta (Panadería, Café y leche…), con su nombre en cada idioma. */
export const categorias = pgTable("categorias", {
  id: serial("id").primaryKey(),
  clave: text("clave").notNull().unique(),
  nombres: jsonb("nombres").$type<Textos>().notNull().default({}),
  icono: text("icono").notNull().default("🍽️"),
  orden: integer("orden").notNull().default(100),
});

export const hoteles = pgTable("hoteles", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  nombre: text("nombre").notNull(),
  ciudad: text("ciudad"),
  logoUrl: text("logo_url"),
  /** Textos de la portada: titulo, subtitulo (cada uno por idioma). */
  textos: jsonb("textos").$type<{ titulo?: Textos; subtitulo?: Textos }>().notNull().default({}),
  activo: boolean("activo").notNull().default(true),
  notas: text("notas"),
  /** Tope de personas con acceso que puede tener el hotel (lo decide el administrador). */
  maxUsuarios: integer("max_usuarios").notNull().default(3),
  ...marcas,
});

/** Ingredientes / artículos comprados. */
export const articulos = pgTable("articulos", {
  id: serial("id").primaryKey(),
  /** Código propio (p. ej. el id antiguo del Excel) o referencia interna. */
  codigo: text("codigo"),
  ean: text("ean"),
  nombre: text("nombre").notNull(),
  nombres: jsonb("nombres").$type<Textos>().notNull().default({}),
  descripciones: jsonb("descripciones").$type<Textos>().notNull().default({}),
  marca: text("marca"),
  proveedor: text("proveedor"),
  refProveedor: text("ref_proveedor"),
  /** Peso o volumen de una unidad (g o ml). */
  gramaje: numeric("gramaje", { mode: "number" }),
  unidad: text("unidad").$type<"g" | "ml">().notNull().default("g"),
  formato: text("formato"),
  vidaUtilDias: integer("vida_util_dias"),
  conservacion: text("conservacion"),
  ingredientes: text("ingredientes"),
  alergenos: jsonb("alergenos").$type<MapaAlergenos>().notNull().default({}),
  carneOPescado: boolean("carne_o_pescado").notNull().default(false),
  cerdo: boolean("cerdo").notNull().default(false),
  otroOrigenAnimal: boolean("otro_origen_animal").notNull().default(false),
  nutricionPor: text("nutricion_por").$type<BaseNutricion>().notNull().default("g100"),
  nutricion: jsonb("nutricion").$type<Nutricion>().notNull().default({}),
  fotoUrl: text("foto_url"),
  fichaUrl: text("ficha_url"),
  categoriaId: integer("categoria_id").references(() => categorias.id, { onDelete: "set null" }),
  verificado: boolean("verificado").notNull().default(false),
  verificadoPor: text("verificado_por"),
  verificadoEn: timestamp("verificado_en", { withTimezone: true }),
  activo: boolean("activo").notNull().default(true),
  /** Cualquier otro dato que venga de una importación y no tenga columna propia. */
  extra: jsonb("extra").$type<Record<string, string>>().notNull().default({}),
  hotelId: integer("hotel_id").references(() => hoteles.id, { onDelete: "cascade" }),
  /** Si lo creó un hotel y la central se lo quedó: de qué hotel vino. */
  origenHotelId: integer("origen_hotel_id").references(() => hoteles.id, { onDelete: "set null" }),
  ...marcas,
}, (t) => [index("articulos_ean").on(t.ean), index("articulos_codigo").on(t.codigo), index("articulos_hotel").on(t.hotelId)]);

/** Platos: recetas hechas con artículos. Las cantidades son POR RACIÓN. */
export const platos = pgTable("platos", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  nombres: jsonb("nombres").$type<Textos>().notNull().default({}),
  descripciones: jsonb("descripciones").$type<Textos>().notNull().default({}),
  fotoUrl: text("foto_url"),
  categoriaId: integer("categoria_id").references(() => categorias.id, { onDelete: "set null" }),
  notas: text("notas"),
  activo: boolean("activo").notNull().default(true),
  hotelId: integer("hotel_id").references(() => hoteles.id, { onDelete: "cascade" }),
  origenHotelId: integer("origen_hotel_id").references(() => hoteles.id, { onDelete: "set null" }),
  ...marcas,
});

export const platoIngredientes = pgTable("plato_ingredientes", {
  id: serial("id").primaryKey(),
  platoId: integer("plato_id").notNull().references(() => platos.id, { onDelete: "cascade" }),
  articuloId: integer("articulo_id").notNull().references(() => articulos.id, { onDelete: "restrict" }),
  cantidad: numeric("cantidad", { mode: "number" }).notNull(),
  unidad: text("unidad").$type<Unidad>().notNull().default("g"),
  orden: integer("orden").notNull().default(0),
}, (t) => [index("plato_ing_plato").on(t.platoId), index("plato_ing_articulo").on(t.articuloId)]);

/** Menús (paquetes): Buffet 1, Carta de verano… */
export const menus = pgTable("menus", {
  id: serial("id").primaryKey(),
  nombre: text("nombre").notNull(),
  descripcion: text("descripcion"),
  /** Si tiene hotel, es la lista de extras propia de ese hotel. */
  hotelId: integer("hotel_id").references(() => hoteles.id, { onDelete: "cascade" }),
  ...marcas,
});

/** Cada línea de un menú: un artículo o un plato, con su nombre visible y su ración. */
export const menuItems = pgTable("menu_items", {
  id: serial("id").primaryKey(),
  menuId: integer("menu_id").notNull().references(() => menus.id, { onDelete: "cascade" }),
  articuloId: integer("articulo_id").references(() => articulos.id, { onDelete: "restrict" }),
  platoId: integer("plato_id").references(() => platos.id, { onDelete: "restrict" }),
  /** Nombre que verá el cliente; si está vacío se usa el del artículo o plato. */
  nombres: jsonb("nombres").$type<Textos>().notNull().default({}),
  descripciones: jsonb("descripciones").$type<Textos>().notNull().default({}),
  categoriaId: integer("categoria_id").references(() => categorias.id, { onDelete: "set null" }),
  /** Texto de la ración tal como se muestra: «1 ud (60 g)», «1 taza (200 ml)». */
  racionTexto: text("racion_texto"),
  racionCantidad: numeric("racion_cantidad", { mode: "number" }),
  racionUnidad: text("racion_unidad").$type<Unidad>(),
  orden: integer("orden").notNull().default(0),
  activo: boolean("activo").notNull().default(true),
}, (t) => [index("menu_items_menu").on(t.menuId)]);

/** Menús asignados a cada hotel. */
export const hotelMenus = pgTable("hotel_menus", {
  hotelId: integer("hotel_id").notNull().references(() => hoteles.id, { onDelete: "cascade" }),
  menuId: integer("menu_id").notNull().references(() => menus.id, { onDelete: "cascade" }),
  orden: integer("orden").notNull().default(0),
}, (t) => [primaryKey({ columns: [t.hotelId, t.menuId] })]);

/** Líneas de un menú compartido que un hotel concreto ha decidido ocultar. */
export const hotelOcultos = pgTable("hotel_ocultos", {
  hotelId: integer("hotel_id").notNull().references(() => hoteles.id, { onDelete: "cascade" }),
  menuItemId: integer("menu_item_id").notNull().references(() => menuItems.id, { onDelete: "cascade" }),
}, (t) => [primaryKey({ columns: [t.hotelId, t.menuItemId] })]);

export const usuarios = pgTable("usuarios", {
  id: serial("id").primaryKey(),
  email: text("email").notNull(),
  nombre: text("nombre").notNull(),
  hash: text("hash").notNull(),
  rol: text("rol").$type<"admin" | "hotel">().notNull(),
  hotelId: integer("hotel_id").references(() => hoteles.id, { onDelete: "cascade" }),
  /** Solo quien tenga este permiso puede marcar algo como verificado. */
  puedeVerificar: boolean("puede_verificar").notNull().default(false),
  /** Papel dentro del hotel: responsable (crea, edita y verifica lo propio), cocina (oculta y muestra), consulta (solo mira). */
  perfil: text("perfil").$type<"responsable" | "cocina" | "consulta">().notNull().default("cocina"),
  /** El administrador puede dejar que esta persona dé acceso a otras de su hotel (hasta el tope del hotel). */
  puedeInvitar: boolean("puede_invitar").notNull().default(false),
  activo: boolean("activo").notNull().default(true),
  ultimoAcceso: timestamp("ultimo_acceso", { withTimezone: true }),
  ...marcas,
}, (t) => [uniqueIndex("usuarios_email").on(t.email)]);

/** Historial: quién cambió qué y cuándo. Importante para inspecciones y reclamaciones. */
export const cambios = pgTable("cambios", {
  id: serial("id").primaryKey(),
  cuando: timestamp("cuando", { withTimezone: true }).defaultNow().notNull(),
  usuarioId: integer("usuario_id"),
  usuarioNombre: text("usuario_nombre").notNull(),
  hotelId: integer("hotel_id"),
  entidad: text("entidad").notNull(),
  entidadId: integer("entidad_id"),
  accion: text("accion").notNull(),
  resumen: text("resumen").notNull(),
  detalle: jsonb("detalle"),
}, (t) => [index("cambios_cuando").on(t.cuando), index("cambios_entidad").on(t.entidad, t.entidadId)]);

/** Elementos de la central que un hotel concreto puede editar (lo marca el administrador). */
export const permisosEdicion = pgTable("permisos_edicion", {
  hotelId: integer("hotel_id").notNull().references(() => hoteles.id, { onDelete: "cascade" }),
  tipo: text("tipo").$type<"articulo" | "plato">().notNull(),
  elementoId: integer("elemento_id").notNull(),
}, (t) => [primaryKey({ columns: [t.hotelId, t.tipo, t.elementoId] })]);

/** Cartas adicionales de un hotel (otro QR con solo algunos de sus menús). La principal es /h/<slug del hotel>. */
export const cartas = pgTable("cartas", {
  id: serial("id").primaryKey(),
  hotelId: integer("hotel_id").notNull().references(() => hoteles.id, { onDelete: "cascade" }),
  slug: text("slug").notNull().unique(),
  nombre: text("nombre").notNull(),
  /** Menús que salen en esta carta (de los del hotel). */
  menuIds: jsonb("menu_ids").$type<number[]>().notNull().default([]),
  activo: boolean("activo").notNull().default(true),
  ...marcas,
});

/** Productos importados, a la espera de que el administrador diga si valen. Los trae y los recoge un proceso aparte. */
export const validaciones = pgTable("validaciones", {
  /** El mismo número que tiene el producto en la base de origen. */
  id: integer("id").primaryKey(),
  datos: jsonb("datos").$type<ProductoPorValidar>().notNull(),
  respuesta: text("respuesta").$type<"vale" | "no" | "duda">(),
  motivos: jsonb("motivos").$type<string[]>().notNull().default([]),
  por: text("por"),
  cuando: timestamp("cuando", { withTimezone: true }),
  /** Ya ha pasado a la base de origen: no se puede deshacer. */
  recogida: boolean("recogida").notNull().default(false),
  creado: timestamp("creado", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("validaciones_respuesta").on(t.respuesta, t.recogida)]);
