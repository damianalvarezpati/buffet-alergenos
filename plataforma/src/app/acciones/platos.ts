"use server";
// Platos (recetas): alta, edición y baja. Sus alérgenos y valores se calculan de los ingredientes.
import { revalidatePath } from "next/cache";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, articulos, menuItems, menus, platoIngredientes, platos } from "@/db";
import { usuarioActual } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { idsArticulosVisibles, puedeEditar } from "@/lib/visibilidad";
import { apuntar } from "@/lib/historial";
import { aCalculo } from "@/lib/carta";
import type { ArticuloCalculo } from "@/lib/calculo";

const esquema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio"),
  nombres: z.record(z.string(), z.string()), descripciones: z.record(z.string(), z.string()),
  fotoUrl: z.string().url().nullable(), categoriaId: z.number().int().nullable(),
  notas: z.string().nullable(), activo: z.boolean(),
  ingredientes: z.array(z.object({
    articuloId: z.number().int(), cantidad: z.number().positive("Cada ingrediente necesita una cantidad mayor que cero"), unidad: z.enum(["g", "ml", "ud"]),
  })),
});
export type DatosPlato = z.input<typeof esquema>;

export interface ArticuloEnPlato extends ArticuloCalculo { id: number; nombre: string; detalle: string }

/** Datos de cálculo de unos artículos (para añadirlos a un plato y ver el resultado al momento). */
export async function articulosParaPlato(ids: number[], hotelId: number | null = null): Promise<ArticuloEnPlato[]> {
  const u = await usuarioActual();
  if (!u || !ids.length) return [];
  const permitidos = await idsArticulosVisibles(u, ids, u.rol === "admin" ? hotelId : u.hotelId);
  const filas = await db.select().from(articulos).where(inArray(articulos.id, [...permitidos, -1]));
  return filas
    .map((a) => ({ ...aCalculo(a), id: a.id, nombre: a.nombre, detalle: [a.marca, a.gramaje ? `${a.gramaje} ${a.unidad}/ud` : null].filter(Boolean).join(" · ") }));
}

export async function guardarPlato(id: number | null, datos: DatosPlato, hotelId: number | null = null): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const u = await usuarioActual();
  if (!u) return { ok: false, error: "La sesión ha caducado." };
  if (!puede(u, "crear")) return { ok: false, error: "Tu usuario no puede crear ni editar platos." };
  const p = esquema.safeParse(datos);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const { ingredientes, ...d } = p.data;

  // Un hotel solo puede usar ingredientes que ve (los suyos y los que le da la central)
  const hotelDelPlato = u.rol === "admin" ? hotelId : u.hotelId;
  if (ingredientes.length && (u.rol !== "admin" || hotelDelPlato !== null)) {
    const ids = [...new Set(ingredientes.map((i) => i.articuloId))];
    const ok = await idsArticulosVisibles(u, ids, hotelDelPlato);
    if (ids.some((i) => !ok.has(i))) return { ok: false, error: "Hay un ingrediente que no tienes disponible." };
  }

  let platoId = id;
  if (id === null) {
    const destino = u.rol === "admin" ? hotelId : u.hotelId;
    if (u.rol !== "admin" && destino === null) return { ok: false, error: "No tienes permiso." };
    [{ id: platoId }] = await db.insert(platos).values({ ...d, hotelId: destino }).returning({ id: platos.id });
    await apuntar(u, { entidad: "plato", entidadId: platoId, accion: "crear", resumen: `Nuevo plato «${d.nombre}»`, hotelId: destino });
  } else {
    const [antes] = await db.select().from(platos).where(eq(platos.id, id)).limit(1);
    if (!antes) return { ok: false, error: "Ese plato ya no existe." };
    if (!(await puedeEditar(u, "plato", antes))) return { ok: false, error: "Este plato lo gestiona la central. Puedes ocultarlo en tu carta o crear uno propio." };
    await db.update(platos).set({ ...d, actualizado: new Date() }).where(eq(platos.id, id));
    await apuntar(u, { entidad: "plato", entidadId: id, accion: "editar", resumen: `Editado el plato «${d.nombre}» (${ingredientes.length} ingredientes)`, hotelId: antes.hotelId });
  }
  // La receta se reescribe entera
  await db.delete(platoIngredientes).where(eq(platoIngredientes.platoId, platoId!));
  if (ingredientes.length) {
    await db.insert(platoIngredientes).values(ingredientes.map((i, n) => ({ ...i, platoId: platoId!, orden: n })));
  }
  // La carta de los hoteles que lo sirven muestra la fecha nueva
  const usados = await db.select({ m: menuItems.menuId }).from(menuItems).where(eq(menuItems.platoId, platoId!));
  if (usados.length) await db.update(menus).set({ actualizado: new Date() }).where(inArray(menus.id, usados.map((x) => x.m)));
  revalidatePath("/admin/platos");
  revalidatePath("/hotel", "layout");
  return { ok: true, id: platoId! };
}

export async function borrarPlato(id: number): Promise<{ ok: boolean; error?: string }> {
  const u = await usuarioActual();
  const [p] = await db.select().from(platos).where(eq(platos.id, id)).limit(1);
  if (!u || !p) return { ok: false, error: "Ese plato ya no existe." };
  if (u.rol !== "admin" && (!puede(u, "crear") || p.hotelId !== u.hotelId)) return { ok: false, error: "No tienes permiso para borrar este plato." };
  const usos = await db.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.platoId, id)).limit(1);
  if (usos.length) return { ok: false, error: "Está en algún menú. Quítalo de ahí primero, o desactívalo." };
  await db.delete(platos).where(eq(platos.id, id));
  await apuntar(u, { entidad: "plato", entidadId: id, accion: "borrar", resumen: `Borrado el plato «${p.nombre}»`, hotelId: p.hotelId });
  revalidatePath("/admin/platos");
  return { ok: true };
}
