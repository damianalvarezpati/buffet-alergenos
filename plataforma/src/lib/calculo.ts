// Cálculos de alérgenos, dietas y valores nutricionales.
// Funciones puras (sin base de datos), probadas en scripts/pruebas.test.ts.

import {
  ALERGENOS, NUTRIENTES,
  type BaseNutricion, type MapaAlergenos, type Nutricion, type Unidad,
} from "./constantes";

/** Lo mínimo de un artículo que hace falta para calcular. */
export interface ArticuloCalculo {
  alergenos: MapaAlergenos;
  nutricion: Nutricion;
  nutricionPor: BaseNutricion;
  gramaje: number | null;
  carneOPescado: boolean;
  cerdo: boolean;
  otroOrigenAnimal: boolean;
  verificado: boolean;
}

export interface Cantidad {
  cantidad: number;
  unidad: Unidad;
}

/**
 * Cuántas veces hay que multiplicar los valores del artículo para obtener los de `c`.
 * Devuelve null si no se puede saber (p. ej. ración en gramos y valores por unidad sin gramaje).
 */
export function factor(a: Pick<ArticuloCalculo, "nutricionPor" | "gramaje">, c: Cantidad): number | null {
  if (!(c.cantidad > 0)) return null;
  const gramaje = a.gramaje && a.gramaje > 0 ? a.gramaje : null;
  if (a.nutricionPor === "ud") {
    if (c.unidad === "ud") return c.cantidad;
    return gramaje ? c.cantidad / gramaje : null;
  }
  // Valores por 100 g o por 100 ml
  if (c.unidad === "ud") return gramaje ? (c.cantidad * gramaje) / 100 : null;
  return c.cantidad / 100;
}

/** Valores nutricionales de una cantidad de artículo. null = no se puede calcular. */
export function nutricionDe(a: ArticuloCalculo, c: Cantidad): Nutricion | null {
  const f = factor(a, c);
  if (f === null) return null;
  const r: Nutricion = {};
  for (const n of NUTRIENTES) {
    const v = a.nutricion[n];
    if (typeof v === "number" && Number.isFinite(v)) r[n] = v * f;
  }
  return r;
}

/** Suma varias nutriciones. Si alguna es null (no calculable), el total también lo es. */
export function sumarNutricion(lista: (Nutricion | null)[]): Nutricion | null {
  if (lista.some((x) => x === null)) return null;
  const total: Nutricion = {};
  for (const n of NUTRIENTES) {
    let s = 0, hay = false;
    for (const x of lista) {
      const v = x![n];
      if (typeof v === "number") { s += v; hay = true; }
    }
    if (hay) total[n] = s;
  }
  return total;
}

/** Une los alérgenos de varios artículos: «contiene» gana a «trazas». */
export function unirAlergenos(lista: MapaAlergenos[]): MapaAlergenos {
  const r: MapaAlergenos = {};
  for (const m of lista) {
    for (const a of ALERGENOS) {
      if (m[a] === "X") r[a] = "X";
      else if (m[a] === "T" && r[a] !== "X") r[a] = "T";
    }
  }
  return r;
}

export interface Ingrediente extends Cantidad {
  articulo: ArticuloCalculo;
}

/** Datos calculados de un plato a partir de sus ingredientes (cantidades por ración). */
export function calcularPlato(ingredientes: Ingrediente[]) {
  return {
    alergenos: unirAlergenos(ingredientes.map((i) => i.articulo.alergenos)),
    nutricion: ingredientes.length ? sumarNutricion(ingredientes.map((i) => nutricionDe(i.articulo, i))) : null,
    carneOPescado: ingredientes.some((i) => i.articulo.carneOPescado),
    cerdo: ingredientes.some((i) => i.articulo.cerdo),
    otroOrigenAnimal: ingredientes.some((i) => i.articulo.otroOrigenAnimal),
    // Un plato está verificado solo si lo están todos sus ingredientes
    verificado: ingredientes.length > 0 && ingredientes.every((i) => i.articulo.verificado),
    gramos: ingredientes.reduce((s, i) => s + (i.unidad === "ud" ? (i.cantidad * (i.articulo.gramaje ?? 0)) : i.cantidad), 0),
  };
}

/**
 * Lee un texto de ración como «1 ud (60 g)», «30 g», «1 taza (200 ml)», «2 huevos».
 * - cantidad/unidad: la ración en la unidad más útil para calcular.
 * - gramaje: peso de UNA unidad, si el texto lo permite deducir.
 */
export function leerRacion(texto: string | null | undefined): { cantidad: number; unidad: Unidad; gramaje: number | null; peso: number | null } | null {
  const s = String(texto ?? "").trim().toLowerCase().replace(",", ".");
  if (!s) return null;
  const peso = s.match(/(\d+(?:\.\d+)?)\s*(g|ml)\b/);
  const inicio = s.match(/^(\d+(?:\.\d+)?)\s*([a-záéíóúñ]+)?/);
  const n = inicio ? parseFloat(inicio[1]) : 1;
  const palabra = inicio?.[2] ?? "";
  // «30 g», «200 ml»: la ración es directamente un peso
  if (peso && (palabra === "g" || palabra === "ml")) {
    return { cantidad: parseFloat(peso[1]), unidad: peso[2] as Unidad, gramaje: null, peso: parseFloat(peso[1]) };
  }
  // «1 taza (200 ml)», «1 porción (80 g)»: piezas sin unidad fija → se calcula por el peso total
  if (peso && /^(taza|vaso|porci|raci|cuchar)/.test(palabra)) {
    return { cantidad: parseFloat(peso[1]), unidad: peso[2] as Unidad, gramaje: null, peso: parseFloat(peso[1]) };
  }
  // «1 ud (60 g)», «2 uds (80 g)», «1 sobre (5 g)», «1 rebanada (30 g)»: unidades con peso conocido
  if (peso) {
    const total = parseFloat(peso[1]);
    return { cantidad: n, unidad: "ud", gramaje: n > 0 ? total / n : null, peso: total };
  }
  // «1 ud», «2 huevos», «1 rodaja», «1 dosis»: unidades sin peso
  return { cantidad: n, unidad: "ud", gramaje: null, peso: null };
}

/** Texto legible de una cantidad: «60 g», «2 ud». */
export function textoCantidad(c: Cantidad): string {
  const n = Math.round(c.cantidad * 10) / 10;
  return `${n.toLocaleString("es-ES")} ${c.unidad}`;
}
