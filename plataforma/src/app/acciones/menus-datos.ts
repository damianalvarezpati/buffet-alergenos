"use server";
// Datos de los productos de un menú tal como los necesita el editor (nombre base, alérgenos, cálculo).
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, articulos, hotelMenus, menuItems, menus, platos } from "@/db";
import { usuarioActual } from "@/lib/sesion";
import { idsArticulosVisibles, idsPlatosVisibles } from "@/lib/visibilidad";
import { aCalculo, calcularPlatos } from "@/lib/carta";
import type { ArticuloCalculo } from "@/lib/calculo";
import type { MapaAlergenos, Nutricion, Textos } from "@/lib/constantes";

export interface BaseLinea {
  tipo: "articulo" | "plato";
  id: number;
  nombre: string;
  nombres: Textos;
  detalle: string;
  fotoUrl: string | null;
  alergenos: MapaAlergenos;
  categoriaId: number | null;
  /** Para ingredientes: datos para calcular la ración. */
  calculo: ArticuloCalculo | null;
  /** Para platos: valores de una ración. */
  porRacion: Nutricion | null;
}

/** Datos de unos productos. Un hotel solo recibe los que ve; el administrador, los de la central o los del hotel indicado. */
export async function datosBaseLineas(refs: { tipo: "articulo" | "plato"; id: number }[], hotelId: number | null = null): Promise<BaseLinea[]> {
  const u = await usuarioActual();
  if (!u) return [];
  const h = u.rol === "admin" ? hotelId : u.hotelId;
  const okA = await idsArticulosVisibles(u, refs.filter((r) => r.tipo === "articulo").map((r) => r.id), h);
  const okP = await idsPlatosVisibles(u, refs.filter((r) => r.tipo === "plato").map((r) => r.id), h);
  const aIds = [...okA];
  const pIds = [...okP];
  const arts = aIds.length ? await db.select().from(articulos).where(inArray(articulos.id, aIds)) : [];
  const pls = pIds.length ? await db.select().from(platos).where(inArray(platos.id, pIds)) : [];
  const calc = await calcularPlatos(pIds);
  return refs.map((r): BaseLinea | null => {
    if (r.tipo === "articulo") {
      const a = arts.find((x) => x.id === r.id);
      if (!a) return null;
      return {
        tipo: "articulo", id: a.id, nombre: a.nombre, nombres: a.nombres, fotoUrl: a.fotoUrl, alergenos: a.alergenos, categoriaId: a.categoriaId,
        detalle: [a.marca, a.proveedor, a.gramaje ? `${a.gramaje} ${a.unidad}/ud` : null, a.verificado ? null : "sin verificar"].filter(Boolean).join(" · "),
        calculo: aCalculo(a), porRacion: null,
      };
    }
    const p = pls.find((x) => x.id === r.id);
    const c = calc.get(r.id);
    if (!p || !c) return null;
    return {
      tipo: "plato", id: p.id, nombre: p.nombre, nombres: p.nombres, fotoUrl: p.fotoUrl, alergenos: c.alergenos, categoriaId: p.categoriaId,
      detalle: `Plato${c.verificado ? "" : " · con ingredientes sin verificar"}`, calculo: null, porRacion: c.nutricion,
    };
  }).filter((x): x is BaseLinea => x !== null);
}

/** Líneas de un menú listas para el editor. Solo de un menú que el usuario puede ver. */
export async function lineasParaEditor(menuId: number) {
  const u = await usuarioActual();
  if (!u) return [];
  const [m] = await db.select().from(menus).where(eq(menus.id, menuId)).limit(1);
  if (!m) return [];
  if (u.rol !== "admin") {
    const asignado = (await db.select().from(hotelMenus).where(and(eq(hotelMenus.menuId, menuId), eq(hotelMenus.hotelId, u.hotelId ?? -1))).limit(1)).length > 0;
    if (m.hotelId !== u.hotelId && !asignado) return [];
  }
  const items = await db.select().from(menuItems).where(eq(menuItems.menuId, menuId)).orderBy(asc(menuItems.orden), asc(menuItems.id));
  const bases = await datosBaseLineas(items.map((i) => (i.articuloId ? { tipo: "articulo" as const, id: i.articuloId } : { tipo: "plato" as const, id: i.platoId! })), m.hotelId);
  return items.map((i) => {
    const base = bases.find((b) => (i.articuloId ? b.tipo === "articulo" && b.id === i.articuloId : b.tipo === "plato" && b.id === i.platoId))!;
    return {
      clave: `i${i.id}`, id: i.id, articuloId: i.articuloId, platoId: i.platoId,
      nombres: i.nombres as Record<string, string>, descripciones: i.descripciones as Record<string, string>,
      categoriaId: i.categoriaId, racionTexto: i.racionTexto, racionCantidad: i.racionCantidad, racionUnidad: i.racionUnidad,
      activo: i.activo, base,
    };
  }).filter((l) => l.base);
}
