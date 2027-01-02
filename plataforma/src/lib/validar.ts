// Validar productos importados: qué datos importan y qué puede fallar.
import type { MapaAlergenos, Nutricion } from "@/lib/constantes";

export interface ProductoPorValidar {
  nombre: string;
  fabricante: string;
  formato: string;
  alergenos: MapaAlergenos;
  nutricion: Nutricion;
  por: string;
  foto: string;
  ingredientes: string;
  web: string;
  fuente: string;
  pais: string;
}

/** Los cinco datos que importan. El formato se enseña, pero no cuenta. */
export const DATOS = [
  ["nombre", "Nombre"], ["fabricante", "Fabricante"], ["alergenos", "Alérgenos"], ["nutricion", "Valores nutricionales"], ["foto", "Foto"],
] as const;
export type Dato = (typeof DATOS)[number][0];
export const ENTERO = "entero";

/** ¿El producto no trae este dato? */
export function falta(p: ProductoPorValidar, d: Dato): boolean {
  const v = p[d];
  return typeof v === "string" ? !v.trim() : !Object.keys(v).length;
}

/** Motivos admitidos: «falta:foto», «mal:nombre»… o «entero» (descartar el producto). */
export function motivosValidos(m: unknown): string[] {
  const buenos = new Set<string>([ENTERO, ...DATOS.flatMap(([d]) => [`falta:${d}`, `mal:${d}`])]);
  return Array.isArray(m) ? [...new Set(m.filter((x): x is string => typeof x === "string" && buenos.has(x)))] : [];
}
