"use server";
// Menús (paquetes): datos, líneas y hoteles a los que se asignan.
import { revalidatePath } from "next/cache";
import { and, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import { z } from "zod";
import { db, articulos, hotelMenus, hoteles, menuItems, menus, platos } from "@/db";
import { usuarioActual, type Usuario } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { idsArticulosVisibles, idsPlatosVisibles } from "@/lib/visibilidad";
import { apuntar } from "@/lib/historial";

const linea = z.object({
  id: z.number().int().nullable(),
  articuloId: z.number().int().nullable(), platoId: z.number().int().nullable(),
  nombres: z.record(z.string(), z.string()), descripciones: z.record(z.string(), z.string()),
  categoriaId: z.number().int().nullable(),
  racionTexto: z.string().trim().nullable(),
  racionCantidad: z.number().positive().nullable(), racionUnidad: z.enum(["g", "ml", "ud"]).nullable(),
  activo: z.boolean(),
}).refine((l) => (l.articuloId === null) !== (l.platoId === null), "Cada línea debe ser un ingrediente o un plato");
const esquema = z.object({ nombre: z.string().trim().min(1, "El menú necesita un nombre"), descripcion: z.string().nullable(), lineas: z.array(linea) });
export type DatosMenu = z.input<typeof esquema>;
export type LineaMenu = z.input<typeof linea>;

/** ¿Puede este usuario editar este menú? Admin: todos. Hotel (Responsable): solo sus menús propios. */
async function permiso(u: Usuario | null, menuId: number) {
  if (!u) return null;
  const [m] = await db.select().from(menus).where(eq(menus.id, menuId)).limit(1);
  if (!m) return null;
  if (u.rol === "admin" || (m.hotelId !== null && m.hotelId === u.hotelId && puede(u, "crear"))) return m;
  return null;
}

/** Nuevo menú: de la central (administrador) o propio de un hotel (Responsable, o el administrador para ese hotel). */
export async function crearMenu(nombre: string, hotelId: number | null = null): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const u = await usuarioActual();
  if (!u || !puede(u, "crear")) return { ok: false, error: "No tienes permiso." };
  const destino = u.rol === "admin" ? hotelId : u.hotelId;
  if (u.rol !== "admin" && destino === null) return { ok: false, error: "No tienes permiso." };
  if (!nombre.trim()) return { ok: false, error: "Escribe un nombre." };
  const [m] = await db.insert(menus).values({ nombre: nombre.trim(), hotelId: destino }).returning({ id: menus.id });
  await apuntar(u, { entidad: "menu", entidadId: m.id, accion: "crear", resumen: `Nuevo menú «${nombre.trim()}»`, hotelId: destino });
  revalidatePath("/admin/menus");
  revalidatePath("/hotel", "layout");
  return { ok: true, id: m.id };
}

/** Duplica un menú con todas sus líneas (para hacer «Buffet 2» a partir de «Buffet 1»). */
export async function duplicarMenu(id: number): Promise<{ ok: true; id: number } | { ok: false; error: string }> {
  const u = await usuarioActual();
  if (u?.rol !== "admin") return { ok: false, error: "No tienes permiso." };
  const [m] = await db.select().from(menus).where(eq(menus.id, id)).limit(1);
  if (!m) return { ok: false, error: "Ese menú ya no existe." };
  const [n] = await db.insert(menus).values({ nombre: `${m.nombre} (copia)`, descripcion: m.descripcion }).returning({ id: menus.id });
  const items = await db.select().from(menuItems).where(eq(menuItems.menuId, id));
  if (items.length) await db.insert(menuItems).values(items.map(({ id: _i, menuId: _m, ...r }) => ({ ...r, menuId: n.id })));
  await apuntar(u, { entidad: "menu", entidadId: n.id, accion: "crear", resumen: `Duplicado el menú «${m.nombre}»` });
  revalidatePath("/admin/menus");
  return { ok: true, id: n.id };
}

export async function guardarMenu(id: number, datos: DatosMenu): Promise<{ ok: true } | { ok: false; error: string }> {
  const u = await usuarioActual();
  const menu = await permiso(u, id);
  if (!menu) return { ok: false, error: "No tienes permiso para editar este menú." };
  const p = esquema.safeParse(datos);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const { lineas, ...d } = p.data;

  // En un menú de hotel solo puede ir lo que ese hotel ve (lo suyo y lo que le da la central).
  // En un menú de la central, nada propio de un hotel (antes hay que pasarlo a la central).
  const aIds = [...new Set(lineas.map((l) => l.articuloId).filter((x): x is number => x !== null))];
  const pIds = [...new Set(lineas.map((l) => l.platoId).filter((x): x is number => x !== null))];
  if (menu.hotelId !== null) {
    const okA = await idsArticulosVisibles(u!, aIds, menu.hotelId);
    const okP = await idsPlatosVisibles(u!, pIds, menu.hotelId);
    if (aIds.some((i) => !okA.has(i)) || pIds.some((i) => !okP.has(i))) return { ok: false, error: "Hay productos que no tienes disponibles." };
  } else {
    const propiosA = aIds.length ? await db.select({ id: articulos.id }).from(articulos).where(and(inArray(articulos.id, aIds), isNotNull(articulos.hotelId))) : [];
    const propiosP = pIds.length ? await db.select({ id: platos.id }).from(platos).where(and(inArray(platos.id, pIds), isNotNull(platos.hotelId))) : [];
    if (propiosA.length || propiosP.length) return { ok: false, error: "Hay productos propios de un hotel. Pásalos antes a la central." };
  }

  await db.update(menus).set({ ...d, actualizado: new Date() }).where(eq(menus.id, id));
  // Las líneas se actualizan conservando su número (los hoteles pueden tener alguna oculta)
  const actuales = await db.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.menuId, id));
  const quedan = new Set(lineas.map((l) => l.id).filter((x): x is number => x !== null));
  const quitar = actuales.map((a) => a.id).filter((x) => !quedan.has(x));
  if (quitar.length) await db.delete(menuItems).where(inArray(menuItems.id, quitar));
  const consultas = lineas.map((l, orden) => {
    const { id: lineaId, ...resto } = l;
    return lineaId && actuales.some((a) => a.id === lineaId)
      ? db.update(menuItems).set({ ...resto, orden }).where(and(eq(menuItems.id, lineaId), eq(menuItems.menuId, id)))
      : db.insert(menuItems).values({ ...resto, menuId: id, orden });
  });
  for (let i = 0; i < consultas.length; i += 100) {
    const tanda = consultas.slice(i, i + 100);
    if (tanda.length) await db.batch(tanda as [typeof tanda[0], ...typeof tanda]);
  }
  await apuntar(u!, { entidad: "menu", entidadId: id, accion: "editar", resumen: `Editado el menú «${d.nombre}» (${lineas.length} productos${quitar.length ? `, ${quitar.length} quitados` : ""})`, hotelId: menu.hotelId });
  revalidatePath(`/admin/menus/${id}`);
  revalidatePath("/hotel", "layout");
  return { ok: true };
}

export async function borrarMenu(id: number): Promise<{ ok: boolean; error?: string }> {
  const u = await usuarioActual();
  const m = await permiso(u, id);
  if (!u || !m) return { ok: false, error: "No tienes permiso." };
  // El menú de extras de un hotel no se borra (es donde van sus productos propios)
  const [primero] = m.hotelId !== null ? await db.select({ id: menus.id }).from(menus).where(eq(menus.hotelId, m.hotelId)).orderBy(menus.id).limit(1) : [];
  if (primero?.id === id) return { ok: false, error: "Este es el menú principal del hotel y no se puede borrar." };
  const asignado = await db.select({ h: hotelMenus.hotelId }).from(hotelMenus).where(eq(hotelMenus.menuId, id));
  if (asignado.length) return { ok: false, error: `Está asignado a ${asignado.length} hotel(es). Quítalo de ellos primero.` };
  await db.delete(menus).where(eq(menus.id, id));
  await apuntar(u, { entidad: "menu", entidadId: id, accion: "borrar", resumen: `Borrado el menú «${m.nombre}»` });
  revalidatePath("/admin/menus");
  return { ok: true };
}

/** Asigna este menú a una lista de hoteles (y lo quita de los demás). */
export async function asignarMenuAHoteles(menuId: number, hotelIds: number[]): Promise<{ ok: boolean; error?: string }> {
  const u = await usuarioActual();
  if (u?.rol !== "admin") return { ok: false, error: "No tienes permiso." };
  const [m] = await db.select().from(menus).where(and(eq(menus.id, menuId), isNull(menus.hotelId))).limit(1);
  if (!m) return { ok: false, error: "Ese menú no existe." };
  const antes = (await db.select({ h: hotelMenus.hotelId }).from(hotelMenus).where(eq(hotelMenus.menuId, menuId))).map((x) => x.h);
  await db.delete(hotelMenus).where(eq(hotelMenus.menuId, menuId));
  if (hotelIds.length) await db.insert(hotelMenus).values(hotelIds.map((h) => ({ hotelId: h, menuId })));
  const nombres = new Map((await db.select({ id: hoteles.id, n: hoteles.nombre }).from(hoteles)).map((h) => [h.id, h.n]));
  const nuevos = hotelIds.filter((h) => !antes.includes(h)).map((h) => nombres.get(h));
  const quitados = antes.filter((h) => !hotelIds.includes(h)).map((h) => nombres.get(h));
  if (nuevos.length || quitados.length) {
    await apuntar(u, { entidad: "menu", entidadId: menuId, accion: "asignar", resumen: `Menú «${m.nombre}»: ${[nuevos.length && `añadido a ${nuevos.join(", ")}`, quitados.length && `quitado de ${quitados.join(", ")}`].filter(Boolean).join("; ")}` });
  }
  revalidatePath(`/admin/menus/${menuId}`);
  return { ok: true };
}
