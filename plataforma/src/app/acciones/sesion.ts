"use server";
// Entrar y salir del panel.
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, usuarios } from "@/db";
import { cerrarSesion, iniciarSesion } from "@/lib/sesion";

export async function entrar(_prev: { error?: string } | undefined, datos: FormData): Promise<{ error?: string }> {
  const email = String(datos.get("email") ?? "").trim().toLowerCase();
  const clave = String(datos.get("clave") ?? "");
  if (!email || !clave) return { error: "Escribe tu correo y tu contraseña." };
  const [u] = await db.select().from(usuarios).where(eq(usuarios.email, email)).limit(1);
  // Mismo mensaje si no existe o si la contraseña no coincide: no se da pista a nadie
  if (!u || !u.activo || !(await bcrypt.compare(clave, u.hash))) return { error: "Correo o contraseña incorrectos." };
  await db.update(usuarios).set({ ultimoAcceso: new Date() }).where(eq(usuarios.id, u.id));
  await iniciarSesion(u.id);
  redirect(u.rol === "admin" ? "/admin" : "/hotel");
}

export async function salir() {
  await cerrarSesion();
  redirect("/entrar");
}
