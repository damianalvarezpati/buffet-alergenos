"use server";
// Acciones que usan varias pantallas: buscar en el catálogo, subir fotos, traducir.
import { put } from "@vercel/blob";
import sharp from "sharp";
import { and, eq, ilike, isNull, or, sql } from "drizzle-orm";
void eq;
import { db, articulos, platos } from "@/db";
import { exigirPermiso, usuarioActual } from "@/lib/sesion";
import { articulosVisibles, platosVisibles } from "@/lib/visibilidad";
import { completarTraducciones } from "@/lib/traducir";
import type { MapaAlergenos, Textos } from "@/lib/constantes";

async function conectado() {
  const u = await usuarioActual();
  if (!u) throw new Error("La sesión ha caducado. Vuelve a entrar.");
  return u;
}

export interface ResultadoBusqueda {
  tipo: "articulo" | "plato";
  id: number;
  nombre: string;
  detalle: string;
  fotoUrl: string | null;
  alergenos: MapaAlergenos;
  propio: boolean;
}

/**
 * Busca artículos y/o platos por nombre, marca, EAN o código.
 * Un hotel solo encuentra lo suyo y lo que la central le ha dado; nunca el catálogo entero ni lo de otro hotel.
 * El administrador, sin hotel, busca en la central; con hotel, ve lo mismo que ese hotel.
 */
export async function buscarCatalogo(texto: string, tipos: ("articulo" | "plato")[] = ["articulo", "plato"], hotelId?: number | null): Promise<ResultadoBusqueda[]> {
  const u = await conectado();
  const hotel = u.rol === "admin" ? (hotelId ?? null) : u.hotelId;
  if (u.rol !== "admin" && hotel === null) return [];
  const q = `%${texto.trim()}%`;
  const res: ResultadoBusqueda[] = [];
  if (tipos.includes("articulo")) {
    const visibles = hotel === null ? isNull(articulos.hotelId) : articulosVisibles(hotel);
    const filas = await db.select().from(articulos)
      .where(and(visibles, eq(articulos.activo, true), texto.trim()
        ? or(ilike(articulos.nombre, q), ilike(articulos.marca, q), ilike(articulos.ean, q), ilike(articulos.codigo, q), ilike(articulos.proveedor, q))
        : undefined))
      .orderBy(articulos.nombre).limit(25);
    res.push(...filas.map((a) => ({
      tipo: "articulo" as const, id: a.id, nombre: a.nombre,
      detalle: [a.marca, a.proveedor, a.gramaje ? `${a.gramaje} ${a.unidad}` : null].filter(Boolean).join(" · "),
      fotoUrl: a.fotoUrl, alergenos: a.alergenos, propio: a.hotelId !== null,
    })));
  }
  if (tipos.includes("plato")) {
    const visibles = hotel === null ? isNull(platos.hotelId) : platosVisibles(hotel);
    const filas = await db.select().from(platos)
      .where(and(visibles, eq(platos.activo, true), texto.trim() ? ilike(platos.nombre, q) : undefined))
      .orderBy(platos.nombre).limit(15);
    res.push(...filas.map((p) => ({ tipo: "plato" as const, id: p.id, nombre: p.nombre, detalle: "Plato", fotoUrl: p.fotoUrl, alergenos: {}, propio: p.hotelId !== null })));
  }
  return res;
}

/** Sube una foto: la recorta en cuadrado, la reduce a 720 px y la guarda en el almacén. */
export async function subirFoto(datos: FormData): Promise<{ url?: string; error?: string }> {
  const u = await usuarioActual();
  try { exigirPermiso(u, "crear"); } catch { try { exigirPermiso(u, "portada"); } catch (e) { return { error: (e as Error).message }; } }
  const archivo = datos.get("archivo");
  const carpeta = String(datos.get("carpeta") ?? "fotos").replace(/[^a-z0-9/_-]/gi, "");
  if (!(archivo instanceof File) || !archivo.size) return { error: "No se ha recibido ninguna imagen." };
  if (archivo.size > 15 * 1024 * 1024) return { error: "La imagen pesa más de 15 MB." };
  try {
    const cuadrada = datos.get("cuadrada") !== "no";
    const img = sharp(Buffer.from(await archivo.arrayBuffer())).rotate();
    const salida = cuadrada
      ? await img.resize(720, 720, { fit: "cover" }).jpeg({ quality: 78 }).toBuffer()
      : await img.resize({ width: 900, withoutEnlargement: true }).png().toBuffer();
    const b = await put(`${carpeta}/${Date.now()}.${cuadrada ? "jpg" : "png"}`, salida, {
      access: "public", contentType: cuadrada ? "image/jpeg" : "image/png", addRandomSuffix: true,
    });
    return { url: b.url };
  } catch (e) {
    console.error("Error al subir foto", e);
    return { error: "No se ha podido procesar la imagen. ¿Es una foto (JPG, PNG, HEIC)?" };
  }
}

/** Rellena los idiomas vacíos. */
export async function traducir(textos: Textos[]): Promise<{ textos?: Textos[]; error?: string }> {
  try {
    exigirPermiso(await usuarioActual(), "crear");
    return { textos: await completarTraducciones(textos) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "No se ha podido traducir." };
  }
}

/** Número de usos de un artículo (en platos y menús), para avisar antes de borrar. */
export async function contarUsos(articuloId: number) {
  const u = await conectado();
  if (u.rol !== "admin") return { platos: 0, menus: 0 };
  const r = await db.execute(sql`
    select (select count(*) from plato_ingredientes where articulo_id = ${articuloId})::int as platos,
           (select count(*) from menu_items where articulo_id = ${articuloId})::int as menus`);
  return r.rows[0] as { platos: number; menus: number };
}
