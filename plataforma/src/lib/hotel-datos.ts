// Datos internos de un hotel que usan las pantallas del servidor (no son acciones: nadie las puede llamar desde fuera).
import "server-only";
import { and, eq, ne, sql } from "drizzle-orm";
import { db, cartas, hoteles, menus } from "@/db";

/** Id del menú principal de productos propios del hotel (el primero que tiene; lo crea si faltara). */
export async function menuExtras(hotelId: number) {
  const [m] = await db.select().from(menus).where(eq(menus.hotelId, hotelId)).orderBy(menus.id).limit(1);
  if (m) return m.id;
  const [h] = await db.select().from(hoteles).where(eq(hoteles.id, hotelId)).limit(1);
  if (!h) throw new Error("Ese hotel no existe.");
  const [n] = await db.insert(menus).values({ nombre: `Propios · ${h.nombre}`, hotelId, descripcion: "Productos propios de este hotel" }).returning({ id: menus.id });
  return n.id;
}

/** Personas activas de un hotel (para el tope). */
export async function personasActivas(hotelId: number) {
  const r = (await db.execute(sql`select count(*)::int as n from usuarios where hotel_id = ${hotelId} and activo`)).rows[0] as { n: number };
  return r.n;
}

/** ¿Está libre esta dirección /h/…? Ni otro hotel ni otra carta pueden tenerla. */
export async function direccionLibre(slug: string, excepto: { hotelId?: number; cartaId?: number } = {}) {
  const [h] = await db.select({ id: hoteles.id }).from(hoteles)
    .where(excepto.hotelId ? and(eq(hoteles.slug, slug), ne(hoteles.id, excepto.hotelId)) : eq(hoteles.slug, slug)).limit(1);
  const [c] = await db.select({ id: cartas.id }).from(cartas)
    .where(excepto.cartaId ? and(eq(cartas.slug, slug), ne(cartas.id, excepto.cartaId)) : eq(cartas.slug, slug)).limit(1);
  return !h && !c;
}


/** Línea del menú de propios del hotel para un producto (si ya está en su carta). */
export async function lineaPropia(hotelId: number, tipo: "articulo" | "plato", id: number) {
  const menuId = await menuExtras(hotelId);
  const r = (await db.execute(sql`select id, categoria_id, racion_texto, racion_cantidad, racion_unidad from menu_items
    where menu_id = ${menuId} and ${tipo === "articulo" ? sql`articulo_id` : sql`plato_id`} = ${id} limit 1`)).rows[0] as
    { id: number; categoria_id: number | null; racion_texto: string | null; racion_cantidad: string | null; racion_unidad: "g" | "ml" | "ud" | null } | undefined;
  return r ? { mostrar: true, categoriaId: r.categoria_id, racionTexto: r.racion_texto ?? "", racionCantidad: r.racion_cantidad === null ? null : Number(r.racion_cantidad), racionUnidad: r.racion_unidad } : null;
}
