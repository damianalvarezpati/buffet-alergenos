"use server";
// Alta, edición, verificación y baja de ingredientes (artículos).
import { revalidatePath } from "next/cache";
import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";
import { db, articulos, menuItems, menus, platoIngredientes } from "@/db";
import { usuarioActual } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { puedeEditar } from "@/lib/visibilidad";
import { apuntar } from "@/lib/historial";
import { ALERGENOS, NOMBRE_ALERGENO, NUTRIENTES } from "@/lib/constantes";

const textos = z.record(z.string(), z.string());
const esquema = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio"),
  nombres: textos, descripciones: textos,
  codigo: z.string().trim().nullable(), ean: z.string().trim().nullable(),
  marca: z.string().trim().nullable(), proveedor: z.string().trim().nullable(), refProveedor: z.string().trim().nullable(),
  gramaje: z.number().positive().nullable(), unidad: z.enum(["g", "ml"]),
  formato: z.string().trim().nullable(), vidaUtilDias: z.number().int().min(0).nullable(),
  conservacion: z.string().trim().nullable(), ingredientes: z.string().trim().nullable(),
  alergenos: z.partialRecord(z.enum(ALERGENOS), z.enum(["X", "T"])),
  carneOPescado: z.boolean(), cerdo: z.boolean(), otroOrigenAnimal: z.boolean(),
  nutricionPor: z.enum(["g100", "ml100", "ud"]),
  nutricion: z.partialRecord(z.enum(NUTRIENTES), z.number().min(0)),
  fotoUrl: z.string().url().nullable(), fichaUrl: z.string().url().nullable().or(z.literal("").transform(() => null)),
  categoriaId: z.number().int().nullable(),
  activo: z.boolean(),
  verificado: z.boolean(),
});
export type DatosArticulo = z.input<typeof esquema>;

type Resultado = { ok: true; id: number; aviso?: string } | { ok: false; error: string };

/** Marca como modificados los menús que usan el artículo, para que la carta muestre la fecha nueva. */
async function tocarMenus(articuloId: number) {
  await db.execute(sql`
    update menus set actualizado = now() where id in (
      select menu_id from menu_items where articulo_id = ${articuloId}
      union select mi.menu_id from menu_items mi join plato_ingredientes pi on pi.plato_id = mi.plato_id where pi.articulo_id = ${articuloId})`);
}

/**
 * Crea o guarda un ingrediente.
 * - Administrador: cualquiera. Con hotelId crea uno propio de ese hotel.
 * - Hotel: solo con perfil Responsable. Crea siempre en su hotel; edita lo suyo o lo de la central con permiso.
 */
export async function guardarArticulo(id: number | null, datos: DatosArticulo, hotelId: number | null = null): Promise<Resultado> {
  const u = await usuarioActual();
  if (!u) return { ok: false, error: "La sesión ha caducado. Vuelve a entrar." };
  if (!puede(u, "crear")) return { ok: false, error: "Tu usuario no puede crear ni editar productos." };
  const p = esquema.safeParse(datos);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const d = p.data;

  if (id === null) {
    const destino = u.rol === "admin" ? hotelId : u.hotelId;
    if (u.rol !== "admin" && destino === null) return { ok: false, error: "No tienes permiso." };
    const verificado = d.verificado && u.puedeVerificar;
    const [n] = await db.insert(articulos).values({
      ...d, hotelId: destino, verificado,
      verificadoPor: verificado ? u.nombre : null, verificadoEn: verificado ? new Date() : null,
    }).returning({ id: articulos.id });
    await apuntar(u, { entidad: "articulo", entidadId: n.id, accion: "crear", resumen: `Nuevo ingrediente «${d.nombre}»`, hotelId: destino, detalle: { alergenos: d.alergenos } });
    revalidatePath("/admin/articulos");
    return { ok: true, id: n.id };
  }

  const [antes] = await db.select().from(articulos).where(eq(articulos.id, id)).limit(1);
  if (!antes) return { ok: false, error: "Ese ingrediente ya no existe." };
  if (!(await puedeEditar(u, "articulo", antes))) return { ok: false, error: "Este ingrediente lo gestiona la central. Puedes ocultarlo en tu carta o crear uno propio." };

  // ¿Han cambiado alérgenos o valores? Entonces la verificación anterior ya no vale
  const cambiosAlergenos = ALERGENOS.filter((a) => (antes.alergenos[a] ?? "") !== (d.alergenos[a] ?? ""));
  const cambioDatos = cambiosAlergenos.length > 0 || JSON.stringify(antes.nutricion) !== JSON.stringify(d.nutricion)
    || antes.nutricionPor !== d.nutricionPor || antes.gramaje !== d.gramaje;
  // Regla: solo queda verificado si se marca la casilla Y (quien guarda puede verificar,
  // o ya estaba verificado y no ha cambiado nada de alérgenos ni valores).
  // La ficha desmarca la casilla sola en cuanto se toca un alérgeno o un valor.
  const verificado = d.verificado && (u.puedeVerificar || (antes.verificado && !cambioDatos));
  const aviso = antes.verificado && !verificado
    ? "El ingrediente ha quedado «sin verificar»: cocina tiene que comprobarlo con la ficha del proveedor." : undefined;
  const verificadoAhora = verificado && (!antes.verificado || cambioDatos);

  await db.update(articulos).set({
    ...d, verificado, actualizado: new Date(),
    ...(verificadoAhora ? { verificadoPor: u.nombre, verificadoEn: new Date() } : {}),
    ...(!verificado ? { verificadoPor: null, verificadoEn: null } : {}),
  }).where(eq(articulos.id, id));

  const resumenAlg = cambiosAlergenos.map((a) => `${NOMBRE_ALERGENO[a]}: ${txtNivel(antes.alergenos[a])} → ${txtNivel(d.alergenos[a])}`);
  await apuntar(u, {
    entidad: "articulo", entidadId: id, accion: verificadoAhora ? "verificar" : "editar", hotelId: antes.hotelId,
    resumen: `${verificadoAhora ? "Verificado" : "Editado"} «${d.nombre}»${resumenAlg.length ? ` (${resumenAlg.join("; ")})` : ""}`,
    detalle: cambiosAlergenos.length ? { alergenosAntes: antes.alergenos, alergenosDespues: d.alergenos } : undefined,
  });
  await tocarMenus(id);
  revalidatePath("/admin/articulos");
  revalidatePath(`/admin/articulos/${id}`);
  revalidatePath("/hotel", "layout");
  return { ok: true, id, aviso };
}

function txtNivel(n: string | undefined) {
  return n === "X" ? "contiene" : n === "T" ? "trazas" : "no";
}

/** Borra si no se usa en ningún sitio; si se usa, solo se puede desactivar. */
export async function borrarArticulo(id: number): Promise<{ ok: boolean; error?: string }> {
  const u = await usuarioActual();
  const [a] = await db.select().from(articulos).where(eq(articulos.id, id)).limit(1);
  if (!a) return { ok: false, error: "Ese ingrediente ya no existe." };
  // Borrar solo lo propio: lo de la central no lo borra un hotel ni con permiso de edición
  if (!u || (u.rol !== "admin" && (!puede(u, "crear") || a.hotelId !== u.hotelId))) return { ok: false, error: "No tienes permiso para borrar este ingrediente." };
  const usos = await db.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.articuloId, id)).limit(1);
  const enPlatos = await db.select({ id: platoIngredientes.id }).from(platoIngredientes).where(eq(platoIngredientes.articuloId, id)).limit(1);
  if (usos.length || enPlatos.length) return { ok: false, error: "Se usa en algún menú o plato. Quítalo de ahí primero, o desactívalo." };
  await db.delete(articulos).where(eq(articulos.id, id));
  await apuntar(u, { entidad: "articulo", entidadId: id, accion: "borrar", resumen: `Borrado el ingrediente «${a.nombre}»`, hotelId: a.hotelId });
  revalidatePath("/admin/articulos");
  return { ok: true };
}

/** Dónde se usa un artículo (para la ficha del administrador). */
export async function usosArticulo(id: number) {
  const u = await usuarioActual();
  if (u?.rol !== "admin") return { enMenus: [], enPlatos: [] };
  const enMenus = await db.select({ menuId: menus.id, nombre: menus.nombre, hotelId: menus.hotelId })
    .from(menuItems).innerJoin(menus, eq(menus.id, menuItems.menuId)).where(eq(menuItems.articuloId, id));
  const enPlatos = (await db.execute(sql`select p.id, p.nombre, pi.cantidad, pi.unidad from plato_ingredientes pi join platos p on p.id = pi.plato_id where pi.articulo_id = ${id} order by p.nombre`)).rows as { id: number; nombre: string; cantidad: number; unidad: string }[];
  return { enMenus, enPlatos };
}

/** Verifica varios de una vez (solo quien tenga permiso de verificar). */
export async function verificarVarios(ids: number[]) {
  const u = await usuarioActual();
  // Solo desde el panel central (antes un hotel podía verificar cualquier ingrediente por su número)
  if (u?.rol !== "admin" || !u.puedeVerificar) return { ok: false, error: "No tienes permiso para verificar." };
  await db.update(articulos).set({ verificado: true, verificadoPor: u.nombre, verificadoEn: new Date() }).where(inArray(articulos.id, ids));
  await apuntar(u, { entidad: "articulo", accion: "verificar", resumen: `Verificados ${ids.length} ingredientes`, detalle: { ids } });
  revalidatePath("/admin/articulos");
  return { ok: true };
}
