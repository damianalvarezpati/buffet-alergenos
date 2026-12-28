"use server";
// Hoteles: alta, datos, menús asignados, cartas y QR, productos ocultos, personas con acceso,
// permisos de edición y «pasar a la central». El administrador manda en todo; cada hotel solo en lo suyo.
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, articulos, cartas, hotelMenus, hotelOcultos, hoteles, menus, permisosEdicion, platoIngredientes, platos, usuarios } from "@/db";
import { hotelQueVeElAdmin, usuarioActual, verComoHotel, type Usuario } from "@/lib/sesion";
import { apuntar } from "@/lib/historial";
import { aSlug } from "@/lib/formato";
import { cabeOtraPersona, perfilesQuePuedeDar, puede, PERFILES, type Perfil } from "@/lib/roles";
import { direccionLibre, personasActivas } from "@/lib/hotel-datos";

type R<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const NO = { ok: false as const, error: "No tienes permiso para esto." };

async function admin(): Promise<Usuario | null> {
  const u = await usuarioActual();
  return u?.rol === "admin" ? u : null;
}

/** Solo menús de la central (nunca el menú propio de otro hotel). */
async function soloCentrales(ids: number[]) {
  if (!ids.length) return [];
  const ok = new Set((await db.select({ id: menus.id }).from(menus).where(and(inArray(menus.id, ids), isNull(menus.hotelId)))).map((m) => m.id));
  return ids.filter((i) => ok.has(i));
}

// ---------- Hotel ----------

/** Crea el hotel y su menú de productos propios. Solo el administrador. */
export async function crearHotel(datos: { nombre: string; slug: string; ciudad: string; menuIds: number[] }): Promise<R<{ id: number }>> {
  const u = await admin();
  if (!u) return NO;
  const nombre = datos.nombre.trim();
  const slug = aSlug(datos.slug || datos.nombre);
  if (!nombre) return { ok: false, error: "Escribe el nombre del hotel." };
  if (!slug) return { ok: false, error: "La dirección no es válida." };
  if (!(await direccionLibre(slug))) return { ok: false, error: `La dirección /h/${slug} ya está en uso.` };
  const [h] = await db.insert(hoteles).values({ nombre, slug, ciudad: datos.ciudad.trim() || null }).returning({ id: hoteles.id });
  await db.insert(menus).values({ nombre: `Propios · ${nombre}`, hotelId: h.id, descripcion: "Productos propios de este hotel" });
  const menuIds = await soloCentrales(datos.menuIds);
  if (menuIds.length) await db.insert(hotelMenus).values(menuIds.map((m, i) => ({ hotelId: h.id, menuId: m, orden: i })));
  await apuntar(u, { entidad: "hotel", entidadId: h.id, accion: "crear", resumen: `Nuevo hotel «${nombre}» (/h/${slug})`, hotelId: h.id });
  revalidatePath("/admin/hoteles");
  return { ok: true, id: h.id };
}

const esquemaDatos = z.object({
  nombre: z.string().trim().min(1, "El nombre es obligatorio"),
  slug: z.string().trim().min(1),
  ciudad: z.string().trim().nullable(),
  logoUrl: z.string().url().nullable(),
  activo: z.boolean(),
  notas: z.string().nullable(),
  textos: z.object({ titulo: z.record(z.string(), z.string()).optional(), subtitulo: z.record(z.string(), z.string()).optional() }),
});
export type DatosHotel = z.input<typeof esquemaDatos>;

/**
 * Guarda los datos del hotel.
 * Administrador: todo. Hotel (perfil Responsable): solo el logo y los textos de la portada.
 */
export async function guardarHotel(id: number, datos: DatosHotel): Promise<R> {
  const u = await usuarioActual();
  if (!u || (u.rol !== "admin" && (u.hotelId !== id || !puede(u, "portada")))) return NO;
  const p = esquemaDatos.safeParse(datos);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const [antes] = await db.select().from(hoteles).where(eq(hoteles.id, id)).limit(1);
  if (!antes) return { ok: false, error: "Ese hotel ya no existe." };
  const d = u.rol === "admin"
    ? { ...p.data, slug: aSlug(p.data.slug) }
    : { nombre: antes.nombre, slug: antes.slug, ciudad: antes.ciudad, activo: antes.activo, notas: antes.notas, logoUrl: p.data.logoUrl, textos: p.data.textos };
  if (d.slug !== antes.slug && !(await direccionLibre(d.slug, { hotelId: id }))) return { ok: false, error: `La dirección /h/${d.slug} ya está en uso.` };
  await db.update(hoteles).set({ ...d, actualizado: new Date() }).where(eq(hoteles.id, id));
  await apuntar(u, { entidad: "hotel", entidadId: id, accion: "editar", hotelId: id,
    resumen: `Datos de «${d.nombre}» actualizados${d.slug !== antes.slug ? ` (dirección: /h/${antes.slug} → /h/${d.slug}; el QR antiguo deja de funcionar)` : ""}` });
  revalidatePath(`/admin/hoteles/${id}`);
  revalidatePath("/hotel", "layout");
  return { ok: true };
}

/** Menús de la central asignados al hotel, en orden. Solo el administrador. */
export async function asignarMenus(hotelId: number, menuIds: number[]): Promise<R> {
  const u = await admin();
  if (!u) return NO;
  const ids = await soloCentrales(menuIds);
  await db.delete(hotelMenus).where(eq(hotelMenus.hotelId, hotelId));
  if (ids.length) await db.insert(hotelMenus).values(ids.map((m, i) => ({ hotelId, menuId: m, orden: i })));
  await db.update(hoteles).set({ actualizado: new Date() }).where(eq(hoteles.id, hotelId));
  await apuntar(u, { entidad: "hotel", entidadId: hotelId, hotelId, accion: "asignar", resumen: `Menús del hotel actualizados (${ids.length})` });
  revalidatePath(`/admin/hoteles/${hotelId}`);
  return { ok: true };
}

/** Oculta o vuelve a mostrar en la carta del hotel un producto. Responsable y Cocina (y el administrador). */
export async function ocultarLinea(hotelId: number, menuItemId: number, ocultar: boolean, nombre: string): Promise<R> {
  const u = await usuarioActual();
  if (!u || (u.rol !== "admin" && (u.hotelId !== hotelId || !puede(u, "ocultar")))) return NO;
  // La línea tiene que ser de un menú de este hotel (asignado o propio)
  const [linea] = (await db.execute(sql`select mi.id from menu_items mi join menus m on m.id = mi.menu_id
    where mi.id = ${menuItemId} and (m.hotel_id = ${hotelId} or m.id in (select menu_id from hotel_menus where hotel_id = ${hotelId}))`)).rows;
  if (!linea) return NO;
  if (ocultar) await db.insert(hotelOcultos).values({ hotelId, menuItemId }).onConflictDoNothing();
  else await db.delete(hotelOcultos).where(and(eq(hotelOcultos.hotelId, hotelId), eq(hotelOcultos.menuItemId, menuItemId)));
  await db.update(hoteles).set({ actualizado: new Date() }).where(eq(hoteles.id, hotelId));
  await apuntar(u, { entidad: "hotel", entidadId: hotelId, hotelId, accion: ocultar ? "ocultar" : "mostrar", resumen: `${ocultar ? "Ocultado" : "Vuelto a mostrar"} «${nombre}» en la carta` });
  revalidatePath("/hotel", "layout");
  revalidatePath(`/admin/hoteles/${hotelId}`);
  return { ok: true };
}

/** El administrador entra al panel de un hotel tal como lo ve el hotel. */
export async function entrarComoHotel(hotelId: number) {
  const u = await admin();
  if (!u) redirect("/entrar");
  await verComoHotel(hotelId);
  redirect("/hotel");
}
export async function salirDeHotel() {
  const h = await hotelQueVeElAdmin();
  await verComoHotel(null);
  redirect(h ? `/admin/hoteles/${h}` : "/admin/hoteles");
}

// ---------- Cartas adicionales (otro QR con algunos menús) ----------

export async function guardarCarta(hotelId: number, d: { id: number | null; nombre: string; slug: string; menuIds: number[]; activo: boolean }): Promise<R<{ id: number }>> {
  const u = await admin();
  if (!u) return NO;
  const nombre = d.nombre.trim();
  const slug = aSlug(d.slug || `${nombre}`);
  if (!nombre) return { ok: false, error: "Ponle un nombre a la carta." };
  if (!slug) return { ok: false, error: "La dirección no es válida." };
  if (!(await direccionLibre(slug, { cartaId: d.id ?? undefined }))) return { ok: false, error: `La dirección /h/${slug} ya está en uso.` };
  // Solo menús de este hotel: asignados o propios
  const delHotel = new Set((await db.execute(sql`select menu_id as id from hotel_menus where hotel_id = ${hotelId} union select id from menus where hotel_id = ${hotelId}`)).rows.map((r) => Number((r as { id: number }).id)));
  const menuIds = d.menuIds.filter((m) => delHotel.has(m));
  if (!menuIds.length) return { ok: false, error: "Elige al menos un menú." };
  let id = d.id;
  if (id === null) [{ id }] = await db.insert(cartas).values({ hotelId, nombre, slug, menuIds, activo: d.activo }).returning({ id: cartas.id });
  else await db.update(cartas).set({ nombre, slug, menuIds, activo: d.activo, actualizado: new Date() }).where(and(eq(cartas.id, id), eq(cartas.hotelId, hotelId)));
  await apuntar(u, { entidad: "hotel", entidadId: hotelId, hotelId, accion: d.id === null ? "crear" : "editar", resumen: `Carta «${nombre}» (/h/${slug}) con ${menuIds.length} menú(s)` });
  revalidatePath(`/admin/hoteles/${hotelId}`);
  return { ok: true, id: id! };
}

export async function borrarCarta(id: number): Promise<R> {
  const u = await admin();
  if (!u) return NO;
  const [c] = await db.select().from(cartas).where(eq(cartas.id, id)).limit(1);
  if (!c) return { ok: false, error: "Esa carta ya no existe." };
  await db.delete(cartas).where(eq(cartas.id, id));
  await apuntar(u, { entidad: "hotel", entidadId: c.hotelId, hotelId: c.hotelId, accion: "borrar", resumen: `Borrada la carta «${c.nombre}» (/h/${c.slug}); su QR deja de funcionar` });
  revalidatePath(`/admin/hoteles/${c.hotelId}`);
  return { ok: true };
}

// ---------- Lo que la central comparte o se queda ----------

/** Hoteles que pueden editar un ingrediente o plato de la central. Solo el administrador. */
export async function guardarPermisosEdicion(tipo: "articulo" | "plato", elementoId: number, hotelIds: number[]): Promise<R> {
  const u = await admin();
  if (!u) return NO;
  await db.delete(permisosEdicion).where(and(eq(permisosEdicion.tipo, tipo), eq(permisosEdicion.elementoId, elementoId)));
  if (hotelIds.length) await db.insert(permisosEdicion).values(hotelIds.map((h) => ({ hotelId: h, tipo, elementoId })));
  await apuntar(u, { entidad: tipo, entidadId: elementoId, accion: "asignar", resumen: `Permiso de edición: ${hotelIds.length} hotel(es)` });
  revalidatePath(`/admin/${tipo === "articulo" ? "articulos" : "platos"}/${elementoId}`);
  return { ok: true };
}

/**
 * La central se queda un producto creado por un hotel: pasa al catálogo central
 * (para poder ponerlo en menús de otros hoteles). El hotel de origen lo sigue teniendo
 * en su carta y conserva el permiso para editarlo.
 */
export async function pasarACentral(tipo: "articulo" | "plato", id: number): Promise<R> {
  const u = await admin();
  if (!u) return NO;
  const tabla = tipo === "articulo" ? articulos : platos;
  const [el] = await db.select({ id: tabla.id, nombre: tabla.nombre, hotelId: tabla.hotelId }).from(tabla).where(eq(tabla.id, id)).limit(1);
  if (!el || el.hotelId === null) return { ok: false, error: "Ese producto ya es de la central." };
  const origen = el.hotelId;
  const mover = [{ tipo, id }];
  if (tipo === "plato") {
    // Sus ingredientes propios del hotel también pasan (si no, otro hotel no podría usar el plato)
    const ings = await db.select({ id: articulos.id }).from(platoIngredientes).innerJoin(articulos, eq(articulos.id, platoIngredientes.articuloId))
      .where(and(eq(platoIngredientes.platoId, id), eq(articulos.hotelId, origen)));
    mover.push(...ings.map((i) => ({ tipo: "articulo" as const, id: i.id })));
  }
  for (const m of mover) {
    const t = m.tipo === "articulo" ? articulos : platos;
    await db.update(t).set({ hotelId: null, origenHotelId: origen, actualizado: new Date() }).where(eq(t.id, m.id));
    await db.insert(permisosEdicion).values({ hotelId: origen, tipo: m.tipo, elementoId: m.id }).onConflictDoNothing();
  }
  await apuntar(u, { entidad: tipo, entidadId: id, accion: "editar", hotelId: origen, resumen: `«${el.nombre}» pasa a la central${mover.length > 1 ? ` con ${mover.length - 1} ingrediente(s)` : ""}` });
  revalidatePath(`/admin/hoteles/${origen}`);
  return { ok: true };
}

// ---------- Personas con acceso ----------

/** Contraseña legible de 12 caracteres (sin letras que se confundan). */
function nuevaClave() {
  const letras = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(randomBytes(12), (b) => letras[b % letras.length]).join("");
}

/** ¿Puede este usuario tocar a esta persona? Administrador: a todos. Quien puede invitar: a la gente de su hotel que no invita. */
function mandaSobre(u: Usuario, obj: { id: number; rol: string; hotelId: number | null; puedeInvitar: boolean }) {
  if (u.rol === "admin") return true;
  if (!puede(u, "invitar")) return false;
  return obj.rol === "hotel" && obj.hotelId === u.hotelId && (!obj.puedeInvitar || obj.id === u.id);
}

const perfilValido = (p: string | undefined): Perfil => (PERFILES.includes(p as Perfil) ? (p as Perfil) : "consulta");

export async function crearUsuario(datos: { email: string; nombre: string; rol: "admin" | "hotel"; hotelId: number | null; perfil?: Perfil; puedeInvitar?: boolean; puedeVerificar?: boolean }): Promise<R<{ clave: string }>> {
  const u = await usuarioActual();
  if (!u) return NO;
  const esAdmin = u.rol === "admin";
  // Un hotel no da de alta a nadie, salvo que el administrador le haya dado permiso de invitar
  if (!esAdmin && (!puede(u, "invitar") || datos.rol !== "hotel" || datos.hotelId !== u.hotelId)) return NO;
  const email = datos.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "El correo no es válido." };
  if (!datos.nombre.trim()) return { ok: false, error: "Escribe el nombre." };
  if (datos.rol === "hotel" && !datos.hotelId) return { ok: false, error: "Elige el hotel." };
  if (datos.rol === "hotel" && !esAdmin) {
    const [h] = await db.select({ tope: hoteles.maxUsuarios }).from(hoteles).where(eq(hoteles.id, datos.hotelId!)).limit(1);
    if (!h || !cabeOtraPersona(await personasActivas(datos.hotelId!), h.tope)) return { ok: false, error: `Tu hotel ya tiene el máximo de personas (${h?.tope ?? 0}). Pide a la central que lo amplíe.` };
  }
  const [ya] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, email)).limit(1);
  if (ya) return { ok: false, error: "Ya hay un usuario con ese correo." };
  const clave = nuevaClave();
  const perfil = datos.rol === "admin" ? "responsable" : perfilValido(datos.perfil);
  // Quien invita no puede dar un perfil por encima del suyo
  if (!esAdmin && !perfilesQuePuedeDar(u).includes(perfil)) return { ok: false, error: "No puedes dar un perfil con más permisos que el tuyo." };
  const [n] = await db.insert(usuarios).values({
    email, nombre: datos.nombre.trim(), hash: await bcrypt.hash(clave, 10), rol: datos.rol,
    hotelId: datos.rol === "hotel" ? datos.hotelId : null, perfil,
    // Solo el administrador reparte «invitar» y la verificación de administradores
    puedeInvitar: esAdmin && datos.rol === "hotel" ? !!datos.puedeInvitar : false,
    puedeVerificar: esAdmin && datos.rol === "admin" ? datos.puedeVerificar !== false : false,
  }).returning({ id: usuarios.id });
  await apuntar(u, { entidad: "usuario", entidadId: n.id, accion: "crear", hotelId: datos.hotelId, resumen: `Nuevo usuario ${datos.nombre.trim()} (${email})${datos.rol === "hotel" ? `, perfil ${perfil}` : ", administración"}` });
  revalidatePath("/admin/usuarios");
  revalidatePath("/hotel", "layout");
  return { ok: true, clave };
}

export async function restablecerClave(usuarioId: number): Promise<R<{ clave: string }>> {
  const u = await usuarioActual();
  const [obj] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId)).limit(1);
  if (!u || !obj || !mandaSobre(u, obj)) return NO;
  const clave = nuevaClave();
  await db.update(usuarios).set({ hash: await bcrypt.hash(clave, 10), actualizado: new Date() }).where(eq(usuarios.id, usuarioId));
  await apuntar(u, { entidad: "usuario", entidadId: usuarioId, accion: "editar", hotelId: obj.hotelId, resumen: `Nueva contraseña para ${obj.nombre}` });
  return { ok: true, clave };
}

export async function cambiarUsuario(usuarioId: number, cambios: { activo?: boolean; perfil?: Perfil; puedeInvitar?: boolean; puedeVerificar?: boolean }): Promise<R> {
  const u = await usuarioActual();
  const [obj] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId)).limit(1);
  if (!u || !obj || !mandaSobre(u, obj)) return NO;
  if (obj.id === u.id && cambios.activo === false) return { ok: false, error: "No puedes desactivarte a ti mismo." };
  const c: Partial<typeof usuarios.$inferInsert> = {};
  if (cambios.activo !== undefined) c.activo = cambios.activo;
  if (cambios.perfil !== undefined && obj.rol === "hotel") {
    if (obj.id === u.id && u.rol !== "admin") return { ok: false, error: "No puedes cambiar tu propio perfil." };
    c.perfil = perfilValido(cambios.perfil);
    if (u.rol !== "admin" && !perfilesQuePuedeDar(u).includes(c.perfil)) return { ok: false, error: "No puedes dar un perfil con más permisos que el tuyo." };
  }
  if (u.rol === "admin") {
    if (cambios.puedeInvitar !== undefined && obj.rol === "hotel") c.puedeInvitar = cambios.puedeInvitar;
    if (cambios.puedeVerificar !== undefined && obj.rol === "admin") c.puedeVerificar = cambios.puedeVerificar;
  }
  // Reactivar a alguien cuenta para el tope si lo hace el propio hotel
  if (c.activo === true && !obj.activo && u.rol !== "admin" && obj.hotelId) {
    const [h] = await db.select({ tope: hoteles.maxUsuarios }).from(hoteles).where(eq(hoteles.id, obj.hotelId)).limit(1);
    if (!h || !cabeOtraPersona(await personasActivas(obj.hotelId), h.tope)) return { ok: false, error: "Tu hotel ya tiene el máximo de personas." };
  }
  if (!Object.keys(c).length) return NO;
  await db.update(usuarios).set({ ...c, actualizado: new Date() }).where(eq(usuarios.id, usuarioId));
  const partes = [c.activo !== undefined && (c.activo ? "activado" : "desactivado"), c.perfil && `perfil ${c.perfil}`,
    c.puedeInvitar !== undefined && (c.puedeInvitar ? "puede invitar" : "ya no invita"), c.puedeVerificar !== undefined && (c.puedeVerificar ? "verifica" : "ya no verifica")].filter(Boolean);
  await apuntar(u, { entidad: "usuario", entidadId: usuarioId, accion: "editar", hotelId: obj.hotelId, resumen: `${obj.nombre}: ${partes.join(", ")}` });
  revalidatePath("/admin/usuarios");
  revalidatePath("/hotel", "layout");
  return { ok: true };
}

/** Tope de personas de un hotel. Solo el administrador. */
export async function guardarTope(hotelId: number, tope: number): Promise<R> {
  const u = await admin();
  if (!u) return NO;
  if (!Number.isInteger(tope) || tope < 0 || tope > 500) return { ok: false, error: "Escribe un número entre 0 y 500." };
  await db.update(hoteles).set({ maxUsuarios: tope }).where(eq(hoteles.id, hotelId));
  await apuntar(u, { entidad: "hotel", entidadId: hotelId, hotelId, accion: "editar", resumen: `Máximo de personas: ${tope}` });
  revalidatePath(`/admin/hoteles/${hotelId}`);
  return { ok: true };
}

