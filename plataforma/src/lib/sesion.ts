// Sesiones: una cookie firmada con el usuario conectado.
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { db, usuarios } from "@/db";
import { puede, type Accion, type Perfil, type QuienEs } from "./roles";

const COOKIE = "sesion_alergenos";
/** El administrador puede mirar el panel de un hotel «como si fuera él». */
const COOKIE_VER = "ver_hotel";
const DURACION_DIAS = 30;

function clave() {
  const s = process.env.SESION_SECRETO;
  if (!s || s.length < 32) throw new Error("Falta SESION_SECRETO (mínimo 32 caracteres).");
  return new TextEncoder().encode(s);
}

export interface Usuario extends QuienEs {
  id: number;
  nombre: string;
  email: string;
  rol: "admin" | "hotel";
  hotelId: number | null;
  /** Calculado: administradores según su casilla; hotel según su perfil. */
  puedeVerificar: boolean;
  perfil: Perfil;
  puedeInvitar: boolean;
}

export async function iniciarSesion(usuarioId: number) {
  const token = await new SignJWT({ uid: usuarioId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${DURACION_DIAS}d`)
    .sign(clave());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: DURACION_DIAS * 86400,
  });
}

export async function cerrarSesion() {
  (await cookies()).delete(COOKIE);
}

/** Usuario conectado, o null. Se relee de la base para que un usuario desactivado pierda el acceso al momento. */
export async function usuarioActual(): Promise<Usuario | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  let uid: number;
  try {
    const { payload } = await jwtVerify(token, clave());
    uid = Number(payload.uid);
  } catch {
    // Firma caducada o inválida: se trata como «sin sesión»
    return null;
  }
  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, uid)).limit(1);
  if (!u || !u.activo) return null;
  const base = { rol: u.rol, perfil: u.perfil, puedeInvitar: u.puedeInvitar, puedeVerificarAdmin: u.puedeVerificar };
  return {
    id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, hotelId: u.rol === "admin" ? null : u.hotelId,
    perfil: u.perfil, puedeInvitar: u.puedeInvitar, puedeVerificarAdmin: u.puedeVerificar,
    puedeVerificar: puede(base, "verificar"),
  };
}

/** Lanza un error claro si no puede hacer esa acción. Para usar dentro de las acciones del servidor. */
export function exigirPermiso(u: Usuario | null, accion: Accion): asserts u is Usuario {
  if (!u) throw new Error("La sesión ha caducado. Vuelve a entrar.");
  if (!puede(u, accion)) throw new Error("Tu usuario no tiene permiso para esto.");
}

/** Hotel que está viendo el administrador «como el hotel», si lo hay. */
export async function hotelQueVeElAdmin(): Promise<number | null> {
  const v = Number((await cookies()).get(COOKIE_VER)?.value);
  return Number.isInteger(v) && v > 0 ? v : null;
}
export async function verComoHotel(hotelId: number | null) {
  const c = await cookies();
  if (hotelId === null) c.delete(COOKIE_VER);
  else c.set(COOKIE_VER, String(hotelId), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 8 * 3600 });
}

/**
 * Para las pantallas de /hotel: quién es y de qué hotel se trata.
 * Un usuario de hotel, siempre el suyo. El administrador, el que haya elegido en «Ver como el hotel».
 */
export async function contextoHotel(): Promise<{ u: Usuario; hotelId: number; comoAdmin: boolean }> {
  const u = await usuarioActual();
  if (!u) redirect("/entrar");
  if (u.rol === "admin") {
    const h = await hotelQueVeElAdmin();
    if (!h) redirect("/admin/hoteles");
    return { u, hotelId: h, comoAdmin: true };
  }
  if (!u.hotelId) redirect("/entrar");
  return { u, hotelId: u.hotelId, comoAdmin: false };
}

/** Exige administrador. Se llama en cada página y en cada acción del panel central. */
export async function exigirAdmin(): Promise<Usuario> {
  const u = await usuarioActual();
  if (!u) redirect("/entrar");
  if (u.rol !== "admin") redirect("/hotel");
  return u;
}

/** Exige acceso a un hotel: su propio usuario o un administrador. */
export async function exigirHotel(hotelId?: number): Promise<Usuario> {
  const u = await usuarioActual();
  if (!u) redirect("/entrar");
  if (u.rol === "admin") return u;
  if (hotelId !== undefined && u.hotelId !== hotelId) throw new Error("No tienes acceso a este hotel.");
  return u;
}
