"use server";
// Categorías de la carta (Bollería, Fruta, Cafés…): nombre en 10 idiomas, icono y orden.
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import { db, categorias } from "@/db";
import { exigirAdmin } from "@/lib/sesion";
import { apuntar } from "@/lib/historial";
import { aSlug } from "@/lib/formato";
import type { Textos } from "@/lib/constantes";

export async function guardarCategoria(id: number | null, d: { clave: string; nombres: Textos; icono: string; orden: number }): Promise<{ ok: boolean; error?: string }> {
  const u = await exigirAdmin();
  const clave = aSlug(d.clave || d.nombres.es || "").replace(/-/g, "_");
  if (!clave) return { ok: false, error: "Ponle un nombre." };
  if (!d.nombres.es?.trim()) return { ok: false, error: "Falta el nombre en español." };
  try {
    if (id === null) await db.insert(categorias).values({ clave, nombres: d.nombres, icono: d.icono || "🍽️", orden: d.orden });
    else await db.update(categorias).set({ clave, nombres: d.nombres, icono: d.icono || "🍽️", orden: d.orden }).where(eq(categorias.id, id));
  } catch {
    return { ok: false, error: `Ya hay otra categoría con la clave «${clave}».` };
  }
  await apuntar(u, { entidad: "categoria", entidadId: id, accion: id === null ? "crear" : "editar", resumen: `Categoría «${d.nombres.es}» ${id === null ? "creada" : "editada"}` });
  revalidatePath("/admin/categorias");
  return { ok: true };
}

export async function borrarCategoria(id: number): Promise<{ ok: boolean; error?: string }> {
  const u = await exigirAdmin();
  const uso = (await db.execute(sql`select (select count(*) from articulos where categoria_id = ${id}) + (select count(*) from menu_items where categoria_id = ${id}) + (select count(*) from platos where categoria_id = ${id}) as n`)).rows[0] as { n: string };
  if (Number(uso.n) > 0) return { ok: false, error: `La usan ${uso.n} productos. Cámbiales la categoría antes de borrarla.` };
  await db.delete(categorias).where(eq(categorias.id, id));
  await apuntar(u, { entidad: "categoria", entidadId: id, accion: "borrar", resumen: "Categoría borrada" });
  revalidatePath("/admin/categorias");
  return { ok: true };
}
