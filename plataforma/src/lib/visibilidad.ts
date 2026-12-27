// Qué ve cada hotel. Un hotel NO ve todo el catálogo central: solo lo suyo y lo que el
// administrador le ha dado (lo que va en sus menús asignados, los ingredientes de esos
// platos y lo que tenga con permiso de edición). Nunca ve nada de otro hotel.
import "server-only";
import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import { db, articulos, permisosEdicion, platos } from "@/db";
import { puedeEditarElemento } from "./roles";
import type { Usuario } from "./sesion";

/** Menús del hotel: los asignados por la central y los suyos propios. */
const menusDelHotel = (h: number) => sql`(select menu_id from hotel_menus where hotel_id = ${h} union select id from menus where hotel_id = ${h})`;

/** Condición SQL: ingredientes que ve el hotel. */
export function articulosVisibles(h: number): SQL {
  return sql`(${articulos.hotelId} = ${h} or (${articulos.hotelId} is null and (
    ${articulos.id} in (select articulo_id from menu_items where articulo_id is not null and menu_id in ${menusDelHotel(h)})
    or ${articulos.id} in (select pi.articulo_id from plato_ingredientes pi join menu_items mi on mi.plato_id = pi.plato_id where mi.menu_id in ${menusDelHotel(h)})
    or ${articulos.id} in (select pi.articulo_id from plato_ingredientes pi join platos p on p.id = pi.plato_id where p.hotel_id = ${h})
    or ${articulos.id} in (select elemento_id from permisos_edicion where hotel_id = ${h} and tipo = 'articulo')
  )))`;
}

/** Condición SQL: platos que ve el hotel. */
export function platosVisibles(h: number): SQL {
  return sql`(${platos.hotelId} = ${h} or (${platos.hotelId} is null and (
    ${platos.id} in (select plato_id from menu_items where plato_id is not null and menu_id in ${menusDelHotel(h)})
    or ${platos.id} in (select elemento_id from permisos_edicion where hotel_id = ${h} and tipo = 'plato')
  )))`;
}

/** Filtra una lista de ids de ingredientes a los que este usuario puede ver. */
export async function idsArticulosVisibles(u: Usuario, ids: number[], hotelId: number | null = u.hotelId): Promise<Set<number>> {
  if (!ids.length) return new Set();
  const donde = u.rol === "admin" && hotelId === null ? inArray(articulos.id, ids) : and(inArray(articulos.id, ids), articulosVisibles(hotelId ?? -1));
  return new Set((await db.select({ id: articulos.id }).from(articulos).where(donde)).map((r) => r.id));
}
export async function idsPlatosVisibles(u: Usuario, ids: number[], hotelId: number | null = u.hotelId): Promise<Set<number>> {
  if (!ids.length) return new Set();
  const donde = u.rol === "admin" && hotelId === null ? inArray(platos.id, ids) : and(inArray(platos.id, ids), platosVisibles(hotelId ?? -1));
  return new Set((await db.select({ id: platos.id }).from(platos).where(donde)).map((r) => r.id));
}

/** ¿El administrador ha dado a este hotel permiso para editar este elemento de la central? */
export async function tienePermisoCentral(hotelId: number | null, tipo: "articulo" | "plato", id: number) {
  if (hotelId === null) return false;
  const r = await db.select().from(permisosEdicion)
    .where(and(eq(permisosEdicion.hotelId, hotelId), eq(permisosEdicion.tipo, tipo), eq(permisosEdicion.elementoId, id))).limit(1);
  return r.length > 0;
}

/** ¿Puede este usuario editar este ingrediente o plato? */
export async function puedeEditar(u: Usuario | null, tipo: "articulo" | "plato", el: { id: number; hotelId: number | null }) {
  if (!u) return false;
  if (u.rol === "admin") return true;
  const permiso = el.hotelId === null ? await tienePermisoCentral(u.hotelId, tipo, el.id) : false;
  return puedeEditarElemento(u, el, permiso);
}
