"use server";
// Importación masiva (solo administrador). El Excel se lee en el navegador y llega aquí por tandas de filas.
import { revalidatePath } from "next/cache";
import * as XLSX from "xlsx";
import { and, eq, isNull, or } from "drizzle-orm";
import { put } from "@vercel/blob";
import sharp from "sharp";
import { db, articulos } from "@/db";
import { exigirAdmin } from "@/lib/sesion";
import { apuntar } from "@/lib/historial";
import { CAMPOS, importarArticulos, importarExcelBuffet, sugerirMapeo, type Fila, type OpcionesImportacion, type ResultadoImportacion } from "@/lib/importar";

export async function sugerir(cabeceras: string[]) {
  await exigirAdmin();
  return { mapeo: sugerirMapeo(cabeceras), campos: CAMPOS.map(({ clave, etiqueta, grupo }) => ({ clave, etiqueta, grupo })) };
}

export async function importarTanda(filas: Fila[], mapeo: Record<string, string>, op: OpcionesImportacion, desdeFila: number): Promise<{ ok: true; r: ResultadoImportacion } | { ok: false; error: string }> {
  await exigirAdmin();
  try {
    const r = await importarArticulos(filas, mapeo, op);
    // Los avisos llevan el número de fila dentro de la tanda: se pasa al número real del Excel
    r.avisos = r.avisos.map((a) => a.replace(/^Fila (\d+)/, (_, n) => `Fila ${Number(n) + desdeFila}`));
    return { ok: true, r };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo importar esta tanda." };
  }
}

/** Apunta en el historial el resumen de una importación terminada. */
export async function cerrarImportacion(archivo: string, total: { creados: number; actualizados: number; saltados: number }) {
  const u = await exigirAdmin();
  await apuntar(u, { entidad: "importacion", entidadId: null, accion: "importar", resumen: `Importado «${archivo}»: ${total.creados} nuevos, ${total.actualizados} actualizados, ${total.saltados} sin cambios` });
  revalidatePath("/admin/articulos");
}

/** El Excel antiguo de la web del buffet: crea artículos, su menú y (si se pide) el hotel. */
export async function importarBuffet(hojas: Record<string, Fila[]>, op: { menuNombre: string; hotelNombre: string; hotelSlug: string; prefijoCodigo: string }) {
  const u = await exigirAdmin();
  try {
    const libro = XLSX.utils.book_new();
    for (const [n, filas] of Object.entries(hojas)) XLSX.utils.book_append_sheet(libro, XLSX.utils.json_to_sheet(filas), n);
    const r = await importarExcelBuffet(libro, {
      menuNombre: op.menuNombre.trim() || "Desayuno buffet", prefijoCodigo: op.prefijoCodigo,
      hotel: op.hotelNombre.trim() && op.hotelSlug.trim() ? { nombre: op.hotelNombre.trim(), slug: op.hotelSlug.trim() } : null,
    });
    await apuntar(u, { entidad: "importacion", entidadId: r.menuId, accion: "importar", hotelId: r.hotelId, resumen: `Importado Excel de buffet: ${r.articulos} productos, menú «${op.menuNombre}»` });
    revalidatePath("/admin");
    return { ok: true as const, ...r };
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "No se pudo importar." };
  }
}

/** Foto de un artículo del catálogo central, reconocido por el nombre del archivo (su código o su EAN). */
export async function fotoPorCodigo(datos: FormData): Promise<{ ok: boolean; mensaje: string }> {
  await exigirAdmin();
  const archivo = datos.get("archivo");
  const sobrescribir = datos.get("sobrescribir") === "si";
  if (!(archivo instanceof File)) return { ok: false, mensaje: "No llegó el archivo." };
  const clave = archivo.name.replace(/\.\w+$/, "").trim();
  const [a] = await db.select({ id: articulos.id, nombre: articulos.nombre, foto: articulos.fotoUrl }).from(articulos)
    .where(and(isNull(articulos.hotelId), or(eq(articulos.codigo, clave), eq(articulos.ean, clave)))).limit(1);
  if (!a) return { ok: false, mensaje: `${archivo.name}: ningún ingrediente tiene el código o EAN «${clave}».` };
  if (a.foto && !sobrescribir) return { ok: false, mensaje: `${archivo.name}: «${a.nombre}» ya tenía foto (no se ha cambiado).` };
  try {
    const salida = await sharp(Buffer.from(await archivo.arrayBuffer())).rotate().resize(720, 720, { fit: "cover" }).jpeg({ quality: 76 }).toBuffer();
    const b = await put(`fotos/${clave}-${Date.now()}.jpg`, salida, { access: "public", contentType: "image/jpeg" });
    await db.update(articulos).set({ fotoUrl: b.url, actualizado: new Date() }).where(eq(articulos.id, a.id));
    return { ok: true, mensaje: `${archivo.name} → ${a.nombre}` };
  } catch (e) {
    return { ok: false, mensaje: `${archivo.name}: ${e instanceof Error ? e.message : "no se pudo procesar la imagen"}` };
  }
}
