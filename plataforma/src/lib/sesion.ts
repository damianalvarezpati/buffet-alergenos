// Sesiones: una cookie firmada con el usuario conectado.
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { eq } from "drizzle-orm";
import { db, usuarios } from "@/db";

const COOKIE = "sesion_alergenos";
const DURACION_DIAS = 30;

function clave() {
  const s = process.env.SESION_SECRETO;
  if (!s || s.length < 32) throw new Error("Falta SESION_SECRETO (mínimo 32 caracteres).");
  return new TextEncoder().encode(s);
}

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  rol: "admin" | "hotel";
  hotelId: number | null;
  puedeVerificar: boolean;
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
  return { id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, hotelId: u.hotelId, puedeVerificar: u.puedeVerificar };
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
