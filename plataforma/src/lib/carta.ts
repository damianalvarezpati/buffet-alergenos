// Monta la carta de un hotel: sus menús asignados + sus extras, menos lo que haya ocultado.
// El resultado tiene exactamente la forma de las filas del Excel antiguo, para que la
// carta pública (public/carta.html, el diseño Catalonia aprobado) funcione sin cambios.
import "server-only";
import { and, asc, eq, inArray, isNull, or } from "drizzle-orm";
import {
  db, articulos, cartas, categorias, hotelMenus, hotelOcultos, hoteles, menuItems, menus, platoIngredientes, platos,
} from "@/db";
import { ALERGENOS, IDIOMAS, NUTRIENTES, type MapaAlergenos, type Nutricion, type Textos } from "./constantes";
import { calcularPlato, nutricionDe, type ArticuloCalculo } from "./calculo";

type FilaArticulo = typeof articulos.$inferSelect;

export function aCalculo(a: FilaArticulo): ArticuloCalculo {
  return {
    alergenos: a.alergenos, nutricion: a.nutricion, nutricionPor: a.nutricionPor, gramaje: a.gramaje,
    carneOPescado: a.carneOPescado, cerdo: a.cerdo, otroOrigenAnimal: a.otroOrigenAnimal, verificado: a.verificado,
  };
}

/** Datos calculados de varios platos de una vez (alérgenos, nutrición por ración, dietas). */
export async function calcularPlatos(ids: number[]) {
  const mapa = new Map<number, ReturnType<typeof calcularPlato>>();
  if (!ids.length) return mapa;
  const filas = await db
    .select({ ing: platoIngredientes, art: articulos })
    .from(platoIngredientes)
    .innerJoin(articulos, eq(platoIngredientes.articuloId, articulos.id))
    .where(inArray(platoIngredientes.platoId, ids));
  for (const id of ids) {
    const propios = filas.filter((f) => f.ing.platoId === id);
    mapa.set(id, calcularPlato(propios.map((f) => ({ articulo: aCalculo(f.art), cantidad: f.ing.cantidad, unidad: f.ing.unidad }))));
  }
  return mapa;
}

export interface LineaCarta {
  itemId: number;
  menuId: number;
  menuNombre: string;
  propio: boolean;
  oculto: boolean;
  tipo: "articulo" | "plato";
  refId: number;
  nombres: Textos;
  descripciones: Textos;
  categoriaId: number | null;
  racionTexto: string;
  alergenos: MapaAlergenos;
  nutricion: Nutricion | null;
  carneOPescado: boolean;
  cerdo: boolean;
  otroOrigenAnimal: boolean;
  verificado: boolean;
  fotoUrl: string | null;
}

/**
 * Todas las líneas de la carta de un hotel, incluidas las ocultas (marcadas).
 * Con `soloMenus`, solo las de esos menús (para una carta adicional con su propio QR).
 */
export async function lineasCarta(hotelId: number, soloMenus?: number[]): Promise<LineaCarta[]> {
  // Menús del hotel: los asignados + sus menús propios
  const asignados = await db.select({ menuId: hotelMenus.menuId, orden: hotelMenus.orden }).from(hotelMenus).where(eq(hotelMenus.hotelId, hotelId));
  const propios = await db.select({ id: menus.id }).from(menus).where(eq(menus.hotelId, hotelId)).orderBy(menus.id);
  let menuIds = [...asignados.sort((a, b) => a.orden - b.orden).map((a) => a.menuId), ...propios.map((p) => p.id)];
  if (soloMenus) menuIds = soloMenus.filter((m) => menuIds.includes(m));
  if (!menuIds.length) return [];

  const listaMenus = await db.select().from(menus).where(inArray(menus.id, menuIds));
  const items = await db.select().from(menuItems)
    .where(and(inArray(menuItems.menuId, menuIds), eq(menuItems.activo, true)))
    .orderBy(asc(menuItems.orden), asc(menuItems.id));
  const ocultos = new Set((await db.select().from(hotelOcultos).where(eq(hotelOcultos.hotelId, hotelId))).map((o) => o.menuItemId));

  const artIds = [...new Set(items.map((i) => i.articuloId).filter((x): x is number => x !== null))];
  const platoIds = [...new Set(items.map((i) => i.platoId).filter((x): x is number => x !== null))];
  const arts = new Map((artIds.length ? await db.select().from(articulos).where(inArray(articulos.id, artIds)) : []).map((a) => [a.id, a]));
  const pls = new Map((platoIds.length ? await db.select().from(platos).where(inArray(platos.id, platoIds)) : []).map((p) => [p.id, p]));
  const calc = await calcularPlatos(platoIds);

  const orden = new Map(menuIds.map((id, i) => [id, i]));
  const lineas: LineaCarta[] = [];
  for (const it of items.sort((a, b) => (orden.get(a.menuId)! - orden.get(b.menuId)!) || a.orden - b.orden || a.id - b.id)) {
    const menu = listaMenus.find((m) => m.id === it.menuId)!;
    const cantidad = it.racionCantidad && it.racionUnidad ? { cantidad: it.racionCantidad, unidad: it.racionUnidad } : null;
    const comun = {
      itemId: it.id, menuId: menu.id, menuNombre: menu.nombre, propio: menu.hotelId === hotelId,
      oculto: ocultos.has(it.id), categoriaId: it.categoriaId, racionTexto: it.racionTexto ?? "",
    };
    if (it.articuloId) {
      const a = arts.get(it.articuloId);
      if (!a || !a.activo) continue;
      lineas.push({
        ...comun, tipo: "articulo", refId: a.id,
        nombres: mezclar(it.nombres, a.nombres, a.nombre), descripciones: mezclar(it.descripciones, a.descripciones),
        categoriaId: it.categoriaId ?? a.categoriaId,
        alergenos: a.alergenos, nutricion: cantidad ? nutricionDe(aCalculo(a), cantidad) : null,
        carneOPescado: a.carneOPescado, cerdo: a.cerdo, otroOrigenAnimal: a.otroOrigenAnimal,
        verificado: a.verificado, fotoUrl: a.fotoUrl,
      });
    } else if (it.platoId) {
      const p = pls.get(it.platoId);
      const c = calc.get(it.platoId);
      if (!p || !p.activo || !c) continue;
      // La receta está por ración: «2 ud» de un plato = dos raciones
      const raciones = cantidad?.unidad === "ud" ? cantidad.cantidad : 1;
      lineas.push({
        ...comun, tipo: "plato", refId: p.id,
        nombres: mezclar(it.nombres, p.nombres, p.nombre), descripciones: mezclar(it.descripciones, p.descripciones),
        categoriaId: it.categoriaId ?? p.categoriaId,
        alergenos: c.alergenos,
        nutricion: c.nutricion ? Object.fromEntries(Object.entries(c.nutricion).map(([k, v]) => [k, v * raciones])) : null,
        carneOPescado: c.carneOPescado, cerdo: c.cerdo, otroOrigenAnimal: c.otroOrigenAnimal,
        verificado: c.verificado, fotoUrl: p.fotoUrl,
        racionTexto: comun.racionTexto || (c.gramos ? `1 ración (${Math.round(c.gramos)} g)` : "1 ración"),
      });
    }
  }
  return lineas;
}

/** El texto propio de la línea gana; si falta un idioma, se usa el del artículo o plato. */
function mezclar(propio: Textos, base: Textos, nombreInterno?: string): Textos {
  const r: Textos = {};
  for (const l of IDIOMAS) r[l] = propio[l]?.trim() || base[l]?.trim() || "";
  if (!r.es && nombreInterno) r.es = nombreInterno;
  return r;
}

/**
 * Carta pública por su dirección: la principal del hotel (/h/<hotel>) o una carta
 * adicional (/h/<carta>, con solo algunos menús).
 */
export async function hotelPorSlug(slug: string) {
  const [h] = await db.select().from(hoteles).where(and(eq(hoteles.slug, slug), eq(hoteles.activo, true))).limit(1);
  if (h) return { ...h, slugCarta: h.slug, nombreCarta: null as string | null, soloMenus: undefined as number[] | undefined };
  const [c] = await db.select({ c: cartas, h: hoteles }).from(cartas).innerJoin(hoteles, eq(hoteles.id, cartas.hotelId))
    .where(and(eq(cartas.slug, slug), eq(cartas.activo, true), eq(hoteles.activo, true))).limit(1);
  if (!c) return null;
  return { ...c.h, slugCarta: c.c.slug, nombreCarta: c.c.nombre, soloMenus: c.c.menuIds, actualizado: new Date(Math.max(c.h.actualizado.getTime(), c.c.actualizado.getTime())) };
}

const r1 = (v: number) => Math.round(v * 10) / 10;

/** Carta pública en el formato de filas del Excel antiguo (Productos, Categorias, Textos). */
export async function cartaPublica(slug: string) {
  const hotel = await hotelPorSlug(slug);
  if (!hotel) return null;
  const lineas = (await lineasCarta(hotel.id, hotel.soloMenus)).filter((l) => !l.oculto);
  const cats = await db.select().from(categorias).orderBy(asc(categorias.orden), asc(categorias.id));
  const clave = new Map(cats.map((c) => [c.id, c.clave]));

  // Si el mismo artículo o plato llega por dos menús, se muestra una sola vez
  const vistos = new Set<string>();
  const productos = [];
  for (const l of lineas) {
    const k = `${l.tipo}-${l.refId}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    const fila: Record<string, string | number> = {
      id: l.itemId, activo: "SI", verificado: l.verificado ? "SI" : "NO",
      categoria: (l.categoriaId && clave.get(l.categoriaId)) || "otros",
      foto: l.fotoUrl ?? "", racion: l.racionTexto,
      carne_o_pescado: l.carneOPescado ? "SI" : "NO", cerdo: l.cerdo ? "SI" : "NO",
      otro_origen_animal: l.otroOrigenAnimal ? "SI" : "NO",
    };
    for (const a of ALERGENOS) fila[a] = l.alergenos[a] ?? "";
    for (const n of NUTRIENTES) fila[n] = l.nutricion?.[n] !== undefined ? r1(l.nutricion[n]!) : "";
    for (const lg of IDIOMAS) {
      fila[`nombre_${lg}`] = l.nombres[lg] ?? "";
      fila[`descripcion_${lg}`] = l.descripciones[lg] ?? "";
    }
    productos.push(fila);
  }

  const Categorias = cats.map((c) => ({ clave: c.clave, icono: c.icono, ...c.nombres }));
  if (productos.some((p) => p.categoria === "otros") && !cats.some((c) => c.clave === "otros")) {
    Categorias.push({ clave: "otros", icono: "🍽️", es: "Otros", en: "Other" });
  }
  // Fecha de «actualizado»: el último cambio del hotel o de cualquiera de sus menús
  const menuIds = [...new Set(lineas.map((l) => l.menuId))];
  const fechasMenus = menuIds.length ? await db.select({ f: menus.actualizado }).from(menus).where(inArray(menus.id, menuIds)) : [];
  const fecha = new Date(Math.max(hotel.actualizado.getTime(), ...fechasMenus.map((m) => m.f.getTime())))
    .toLocaleDateString("es-ES", { timeZone: "Europe/Berlin" });
  const Textos = [
    { clave: "nombre_hotel", ...Object.fromEntries(IDIOMAS.map((l) => [l, hotel.nombre])) },
    { clave: "fecha_actualizacion", es: fecha },
    { clave: "titulo", ...(hotel.textos.titulo ?? {}) },
    { clave: "subtitulo", ...(hotel.textos.subtitulo ?? {}) },
  ];
  return { hotel: { nombre: hotel.nombre, logo: hotel.logoUrl }, Productos: productos, Categorias, Textos };
}

/** Para listados: artículos del catálogo central + los propios del hotel indicado. */
export function filtroVisibles(tabla: typeof articulos | typeof platos, hotelId: number | null) {
  return hotelId === null ? isNull(tabla.hotelId) : or(isNull(tabla.hotelId), eq(tabla.hotelId, hotelId));
}
