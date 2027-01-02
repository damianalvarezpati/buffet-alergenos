"use server";
// Validar productos importados: pedir los siguientes, responder y deshacer. Solo administradores.
import { and, asc, eq, isNull, notInArray, sql } from "drizzle-orm";
import { db, validaciones } from "@/db";
import { exigirAdmin } from "@/lib/sesion";
import { motivosValidos } from "@/lib/validar";

export async function siguientes(excluir: number[] = []) {
  await exigirAdmin();
  const fuera = excluir.filter(Number.isInteger).slice(0, 200);
  return db.select({ id: validaciones.id, datos: validaciones.datos }).from(validaciones)
    .where(and(isNull(validaciones.respuesta), fuera.length ? notInArray(validaciones.id, fuera) : undefined))
    .orderBy(asc(validaciones.creado), asc(validaciones.id)).limit(30);
}

export async function recuento() {
  await exigirAdmin();
  const r = await db.execute(sql`select count(*) filter (where respuesta is not null)::int as vistos,
    count(*) filter (where respuesta = 'vale')::int as valen, count(*) filter (where respuesta = 'no')::int as no_valen,
    count(*) filter (where respuesta is null)::int as quedan from validaciones`);
  return r.rows[0] as { vistos: number; valen: number; no_valen: number; quedan: number };
}

export async function responder(id: number, respuesta: "vale" | "no" | "duda", motivos: string[] = []): Promise<{ ok: boolean; error?: string }> {
  const u = await exigirAdmin();
  const m = respuesta === "no" ? motivosValidos(motivos) : [];
  if (!Number.isInteger(id) || !["vale", "no", "duda"].includes(respuesta)) return { ok: false, error: "Respuesta no válida." };
  if (respuesta === "no" && !m.length) return { ok: false, error: "Marca qué dato falla." };
  const r = await db.update(validaciones).set({ respuesta, motivos: m, por: u.nombre, cuando: new Date() })
    .where(and(eq(validaciones.id, id), eq(validaciones.recogida, false))).returning({ id: validaciones.id });
  return r.length ? { ok: true } : { ok: false, error: "Ese producto ya estaba cerrado." };
}

export async function deshacer(id: number): Promise<{ ok: boolean; error?: string }> {
  await exigirAdmin();
  const r = await db.update(validaciones).set({ respuesta: null, motivos: [], por: null, cuando: null })
    .where(and(eq(validaciones.id, id), eq(validaciones.recogida, false))).returning({ id: validaciones.id });
  return r.length ? { ok: true } : { ok: false, error: "Ya ha pasado a la base y no se puede deshacer." };
}
