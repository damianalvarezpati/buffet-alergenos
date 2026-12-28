"use server";
// Poner o quitar un producto propio de la carta del hotel, con la ración que ve el cliente.
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, hoteles, menuItems } from "@/db";
import { usuarioActual } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { menuExtras } from "@/lib/hotel-datos";
import { idsArticulosVisibles, idsPlatosVisibles } from "@/lib/visibilidad";

const esquema = z.object({
  mostrar: z.boolean(),
  categoriaId: z.number().int().nullable(),
  racionTexto: z.string().trim().max(80),
  racionCantidad: z.number().positive().nullable(),
  racionUnidad: z.enum(["g", "ml", "ud"]).nullable(),
});
export type EnCarta = z.input<typeof esquema>;

export async function ponerEnCarta(hotelId: number, tipo: "articulo" | "plato", id: number, datos: EnCarta): Promise<{ ok: true } | { ok: false; error: string }> {
  const u = await usuarioActual();
  if (!u || (u.rol !== "admin" && (u.hotelId !== hotelId || !puede(u, "crear")))) return { ok: false, error: "No tienes permiso para esto." };
  const p = esquema.safeParse(datos);
  if (!p.success) return { ok: false, error: "La ración no es válida." };
  const d = p.data;
  const visible = tipo === "articulo" ? await idsArticulosVisibles(u, [id], hotelId) : await idsPlatosVisibles(u, [id], hotelId);
  if (!visible.has(id)) return { ok: false, error: "Ese producto no está disponible en tu hotel." };
  if (d.mostrar && (!d.racionCantidad || !d.racionUnidad)) return { ok: false, error: "Indica la ración que se sirve (por ejemplo 1 ud o 150 g)." };

  const menuId = await menuExtras(hotelId);
  const col = tipo === "articulo" ? menuItems.articuloId : menuItems.platoId;
  const [ya] = await db.select({ id: menuItems.id }).from(menuItems).where(and(eq(menuItems.menuId, menuId), eq(col, id))).limit(1);
  const linea = { categoriaId: d.categoriaId, racionTexto: d.racionTexto || null, racionCantidad: d.racionCantidad, racionUnidad: d.racionUnidad, activo: true };
  if (!d.mostrar) { if (ya) await db.delete(menuItems).where(eq(menuItems.id, ya.id)); }
  else if (ya) await db.update(menuItems).set(linea).where(eq(menuItems.id, ya.id));
  else await db.insert(menuItems).values({ ...linea, menuId, articuloId: tipo === "articulo" ? id : null, platoId: tipo === "plato" ? id : null, orden: 999 });
  await db.update(hoteles).set({ actualizado: new Date() }).where(eq(hoteles.id, hotelId));
  revalidatePath("/hotel", "layout");
  return { ok: true };
}
