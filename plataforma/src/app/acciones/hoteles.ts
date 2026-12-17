"use server";
// Hoteles: alta, datos, menús asignados, productos ocultos y usuarios.
import { revalidatePath } from "next/cache";
import { and, eq, ne } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { db, hotelMenus, hotelOcultos, hoteles, menuItems, menus, usuarios } from "@/db";
import { exigirAdmin, usuarioActual, type Usuario } from "@/lib/sesion";
import { apuntar } from "@/lib/historial";
import { aSlug } from "@/lib/formato";

type R<T = object> = ({ ok: true } & T) | { ok: false; error: string };

async function accesoHotel(hotelId: number): Promise<Usuario | null> {
  const u = await usuarioActual();
  if (!u) return null;
  return u.rol === "admin" || u.hotelId === hotelId ? u : null;
}

/** Crea el hotel y su lista de extras propia. */
export async function crearHotel(datos: { nombre: string; slug: string; ciudad: string; menuIds: number[] }): Promise<R<{ id: number }>> {
  const u = await exigirAdmin();
  const nombre = datos.nombre.trim();
  const slug = aSlug(datos.slug || datos.nombre);
  if (!nombre) return { ok: false, error: "Escribe el nombre del hotel." };
  if (!slug) return { ok: false, error: "La dirección no es válida." };
  const [existe] = await db.select({ id: hoteles.id }).from(hoteles).where(eq(hoteles.slug, slug)).limit(1);
  if (existe) return { ok: false, error: `Ya hay un hotel con la dirección /h/${slug}.` };
  const [h] = await db.insert(hoteles).values({ nombre, slug, ciudad: datos.ciudad.trim() || null }).returning({ id: hoteles.id });
  await db.insert(menus).values({ nombre: `Extras · ${nombre}`, hotelId: h.id, descripcion: "Productos propios de este hotel" });
  if (datos.menuIds.length) await db.insert(hotelMenus).values(datos.menuIds.map((m, i) => ({ hotelId: h.id, menuId: m, orden: i })));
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

export async function guardarHotel(id: number, datos: DatosHotel): Promise<R> {
  const u = await accesoHotel(id);
  if (!u) return { ok: false, error: "No tienes permiso." };
  const p = esquemaDatos.safeParse(datos);
  if (!p.success) return { ok: false, error: p.error.issues[0]?.message ?? "Datos no válidos" };
  const d = { ...p.data, slug: aSlug(p.data.slug) };
  const [antes] = await db.select().from(hoteles).where(eq(hoteles.id, id)).limit(1);
  if (!antes) return { ok: false, error: "Ese hotel ya no existe." };
  // Un hotel no puede cambiarse la dirección ni desactivarse: eso cambia su QR
  if (u.rol !== "admin") { d.slug = antes.slug; d.activo = antes.activo; }
  if (d.slug !== antes.slug) {
    const [otro] = await db.select({ id: hoteles.id }).from(hoteles).where(and(eq(hoteles.slug, d.slug), ne(hoteles.id, id))).limit(1);
    if (otro) return { ok: false, error: `Ya hay otro hotel con la dirección /h/${d.slug}.` };
  }
  await db.update(hoteles).set({ ...d, actualizado: new Date() }).where(eq(hoteles.id, id));
  await apuntar(u, { entidad: "hotel", entidadId: id, accion: "editar", hotelId: id,
    resumen: `Datos del hotel «${d.nombre}» actualizados${d.slug !== antes.slug ? ` (dirección: /h/${antes.slug} → /h/${d.slug}; el QR antiguo deja de funcionar)` : ""}` });
  revalidatePath(`/admin/hoteles/${id}`);
  revalidatePath("/hotel");
  return { ok: true };
}

/** Menús del catálogo central asignados al hotel, en orden. */
export async function asignarMenus(hotelId: number, menuIds: number[]): Promise<R> {
  const u = await exigirAdmin();
  await db.delete(hotelMenus).where(eq(hotelMenus.hotelId, hotelId));
  if (menuIds.length) await db.insert(hotelMenus).values(menuIds.map((m, i) => ({ hotelId, menuId: m, orden: i })));
  await db.update(hoteles).set({ actualizado: new Date() }).where(eq(hoteles.id, hotelId));
  await apuntar(u, { entidad: "hotel", entidadId: hotelId, hotelId, accion: "asignar", resumen: `Menús del hotel actualizados (${menuIds.length})` });
  revalidatePath(`/admin/hoteles/${hotelId}`);
  return { ok: true };
}

/** Oculta o vuelve a mostrar en este hotel una línea de un menú compartido. */
export async function ocultarLinea(hotelId: number, menuItemId: number, ocultar: boolean, nombre: string): Promise<R> {
  const u = await accesoHotel(hotelId);
  if (!u) return { ok: false, error: "No tienes permiso." };
  if (ocultar) await db.insert(hotelOcultos).values({ hotelId, menuItemId }).onConflictDoNothing();
  else await db.delete(hotelOcultos).where(and(eq(hotelOcultos.hotelId, hotelId), eq(hotelOcultos.menuItemId, menuItemId)));
  await db.update(hoteles).set({ actualizado: new Date() }).where(eq(hoteles.id, hotelId));
  await apuntar(u, { entidad: "hotel", entidadId: hotelId, hotelId, accion: ocultar ? "ocultar" : "mostrar", resumen: `${ocultar ? "Ocultado" : "Vuelto a mostrar"} «${nombre}» en la carta` });
  revalidatePath("/hotel");
  revalidatePath(`/admin/hoteles/${hotelId}`);
  return { ok: true };
}

/** Id del menú de extras del hotel (lo crea si faltara). */
export async function menuExtras(hotelId: number) {
  const [m] = await db.select().from(menus).where(eq(menus.hotelId, hotelId)).limit(1);
  if (m) return m.id;
  const [h] = await db.select().from(hoteles).where(eq(hoteles.id, hotelId)).limit(1);
  const [n] = await db.insert(menus).values({ nombre: `Extras · ${h?.nombre ?? hotelId}`, hotelId, descripcion: "Productos propios de este hotel" }).returning({ id: menus.id });
  return n.id;
}

// ---------- Usuarios de un hotel ----------

/** Contraseña legible de 12 caracteres (sin letras que se confundan). */
function nuevaClave() {
  const letras = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(randomBytes(12), (b) => letras[b % letras.length]).join("");
}

export async function crearUsuario(datos: { email: string; nombre: string; rol: "admin" | "hotel"; hotelId: number | null; puedeVerificar: boolean }): Promise<R<{ clave: string }>> {
  const u = await usuarioActual();
  // Un hotel solo puede dar de alta usuarios de su hotel, y sin rol de administrador
  if (!u || (u.rol !== "admin" && (datos.rol !== "hotel" || datos.hotelId !== u.hotelId || !u.puedeVerificar))) return { ok: false, error: "No tienes permiso." };
  const email = datos.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { ok: false, error: "El correo no es válido." };
  if (!datos.nombre.trim()) return { ok: false, error: "Escribe el nombre." };
  if (datos.rol === "hotel" && !datos.hotelId) return { ok: false, error: "Elige el hotel." };
  const [ya] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, email)).limit(1);
  if (ya) return { ok: false, error: "Ya hay un usuario con ese correo." };
  const clave = nuevaClave();
  const [n] = await db.insert(usuarios).values({
    email, nombre: datos.nombre.trim(), hash: await bcrypt.hash(clave, 10), rol: datos.rol,
    hotelId: datos.rol === "hotel" ? datos.hotelId : null, puedeVerificar: datos.puedeVerificar,
  }).returning({ id: usuarios.id });
  await apuntar(u, { entidad: "usuario", entidadId: n.id, accion: "crear", hotelId: datos.hotelId, resumen: `Nuevo usuario ${datos.nombre.trim()} (${email})${datos.puedeVerificar ? ", puede verificar" : ""}` });
  revalidatePath("/admin/usuarios");
  return { ok: true, clave };
}

export async function restablecerClave(usuarioId: number): Promise<R<{ clave: string }>> {
  const u = await usuarioActual();
  const [obj] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId)).limit(1);
  if (!u || !obj || (u.rol !== "admin" && (obj.hotelId !== u.hotelId || obj.rol === "admin" || !u.puedeVerificar))) return { ok: false, error: "No tienes permiso." };
  const clave = nuevaClave();
  await db.update(usuarios).set({ hash: await bcrypt.hash(clave, 10), actualizado: new Date() }).where(eq(usuarios.id, usuarioId));
  await apuntar(u, { entidad: "usuario", entidadId: usuarioId, accion: "editar", hotelId: obj.hotelId, resumen: `Nueva contraseña para ${obj.nombre}` });
  return { ok: true, clave };
}

export async function cambiarUsuario(usuarioId: number, cambios: { activo?: boolean; puedeVerificar?: boolean }): Promise<R> {
  const u = await usuarioActual();
  const [obj] = await db.select().from(usuarios).where(eq(usuarios.id, usuarioId)).limit(1);
  if (!u || !obj || (u.rol !== "admin" && (obj.hotelId !== u.hotelId || obj.rol === "admin" || !u.puedeVerificar))) return { ok: false, error: "No tienes permiso." };
  if (obj.id === u.id && cambios.activo === false) return { ok: false, error: "No puedes desactivarte a ti mismo." };
  await db.update(usuarios).set({ ...cambios, actualizado: new Date() }).where(eq(usuarios.id, usuarioId));
  await apuntar(u, { entidad: "usuario", entidadId: usuarioId, accion: "editar", hotelId: obj.hotelId,
    resumen: `${obj.nombre}: ${cambios.activo !== undefined ? (cambios.activo ? "activado" : "desactivado") : ""}${cambios.puedeVerificar !== undefined ? (cambios.puedeVerificar ? "puede verificar" : "ya no puede verificar") : ""}` });
  revalidatePath("/admin/usuarios");
  return { ok: true };
}

/** Número de líneas visibles por menú (para la ficha del hotel). */
export async function contarLineasMenu(menuId: number) {
  const r = await db.select({ id: menuItems.id }).from(menuItems).where(eq(menuItems.menuId, menuId));
  return r.length;
}
