// Recuperar la contraseña por correo.
// El enlace lleva un token firmado que caduca en 1 hora y sirve una sola vez: incluye una
// huella de la contraseña actual, así que en cuanto se cambia, el enlace deja de valer.
import "server-only";
import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export const CADUCIDAD_MIN = 60;

function secreto() {
  const s = process.env.SESION_SECRETO;
  if (!s || s.length < 32) throw new Error("Falta SESION_SECRETO (mínimo 32 caracteres).");
  return new TextEncoder().encode(s);
}

/** Huella corta de la contraseña guardada (no permite deducirla). */
export function huellaClave(hash: string): string {
  return createHash("sha256").update(hash).digest("hex").slice(0, 16);
}

export async function firmarRecuperacion(usuarioId: number, hash: string): Promise<string> {
  return new SignJWT({ uso: "recuperar", uid: usuarioId, huella: huellaClave(hash) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${CADUCIDAD_MIN}m`)
    .sign(secreto());
}

/** Lo que dice el token si es válido y no ha caducado; null si no sirve. */
export async function leerRecuperacion(token: string | undefined): Promise<{ uid: number; huella: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secreto());
    if (payload.uso !== "recuperar" || typeof payload.uid !== "number" || typeof payload.huella !== "string") return null;
    return { uid: payload.uid, huella: payload.huella };
  } catch {
    // Caducado o manipulado: se trata como enlace no válido
    return null;
  }
}
