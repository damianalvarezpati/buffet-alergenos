"use server";
// Recuperar la contraseña: pedir el enlace por correo y poner una contraseña nueva.
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, usuarios } from "@/db";
import { iniciarSesion } from "@/lib/sesion";
import { correoConfigurado, mandarCorreo } from "@/lib/correo";
import { CADUCIDAD_MIN, firmarRecuperacion, huellaClave, leerRecuperacion } from "@/lib/recuperar-clave";

export type EstadoOlvide = { enviado?: boolean; error?: string };
export type EstadoRestablecer = { error?: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function correoHtml(nombre: string, enlace: string) {
  return `<!doctype html><html><body style="margin:0;background:#f6f5f2;font-family:-apple-system,Helvetica,Arial,sans-serif;color:#1f2022">
<div style="max-width:480px;margin:0 auto;padding:32px 20px">
<p style="font-size:13px;letter-spacing:.32em;font-weight:300;margin:0 0 4px;text-align:center">CATALONIA</p>
<p style="font-size:12px;letter-spacing:.14em;font-weight:600;color:#6b6e75;margin:0 0 24px;text-align:center">ALÉRGENOS · PANEL</p>
<div style="background:#fff;border-radius:16px;padding:28px">
<p style="font-size:18px;font-weight:700;margin:0 0 8px">Hola, ${esc(nombre)}</p>
<p style="font-size:16px;line-height:1.55;margin:0 0 24px">Has pedido cambiar tu contraseña del panel de alérgenos. Pulsa el botón para poner una nueva.</p>
<a href="${esc(enlace)}" style="display:block;text-align:center;background:#1f2022;color:#fff;text-decoration:none;font-weight:700;font-size:16px;padding:16px;border-radius:12px">Poner contraseña nueva</a>
<p style="font-size:14px;line-height:1.5;color:#55585e;margin:24px 0 0">El enlace vale ${CADUCIDAD_MIN} minutos y una sola vez. Si no lo has pedido tú, no hagas nada: tu contraseña sigue igual.</p>
</div></div></body></html>`;
}

export async function pedirRecuperacion(_: EstadoOlvide, fd: FormData): Promise<EstadoOlvide> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Escribe tu correo completo." };
  // Sin servidor de correo el enlace no llegaría: se dice claro en vez de fingir que salió
  if (!correoConfigurado()) return { error: "Ahora mismo no se pueden mandar correos. Pide a un administrador una clave nueva." };

  const [u] = await db.select().from(usuarios).where(eq(usuarios.email, email)).limit(1);
  if (u?.activo) {
    const sitio = (process.env.SITIO_URL ?? "https://alergenos.vercel.app").replace(/\/$/, "");
    const enlace = `${sitio}/restablecer?t=${encodeURIComponent(await firmarRecuperacion(u.id, u.hash))}`;
    await mandarCorreo(email, "Cambia tu contraseña · Alérgenos Catalonia", correoHtml(u.nombre.split(" ")[0], enlace));
  }
  // Misma respuesta exista o no el correo: así no se puede averiguar quién tiene cuenta
  return { enviado: true };
}

export async function restablecerClave(_: EstadoRestablecer, fd: FormData): Promise<EstadoRestablecer> {
  const datos = await leerRecuperacion(String(fd.get("t") ?? ""));
  const caducado = { error: "El enlace ha caducado o ya se usó. Pide otro." };
  if (!datos) return caducado;
  const clave = String(fd.get("clave") ?? "");
  const repetir = String(fd.get("repetir") ?? "");
  if (clave.length < 10) return { error: "Pon al menos 10 caracteres." };
  if (clave !== repetir) return { error: "Las dos contraseñas no coinciden." };

  const [u] = await db.select().from(usuarios).where(eq(usuarios.id, datos.uid)).limit(1);
  if (!u || !u.activo || huellaClave(u.hash) !== datos.huella) return caducado;

  await db.update(usuarios).set({ hash: await bcrypt.hash(clave, 10), actualizado: new Date(), ultimoAcceso: new Date() }).where(eq(usuarios.id, u.id));
  await iniciarSesion(u.id);
  redirect(u.rol === "admin" ? "/admin" : "/hotel");
}
