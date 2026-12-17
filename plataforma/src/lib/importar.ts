// Importación masiva desde Excel o CSV.
//  1. leerLibro: abre el archivo y devuelve sus hojas, cabeceras y unas filas de muestra.
//  2. sugerirMapeo: adivina a qué campo corresponde cada columna por su título.
//  3. importarArticulos: crea o actualiza artículos fila a fila, con avisos de lo que no entienda.
//  4. importarExcelBuffet: importa el Excel antiguo de la web (artículos + menú + hotel).
import "server-only";
import * as XLSX from "xlsx";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db, articulos, categorias, hoteles, hotelMenus, menuItems, menus } from "@/db";
import {
  ALERGENOS, IDIOMAS, NUTRIENTES,
  type Alergeno, type BaseNutricion, type MapaAlergenos, type Nutricion, type Nutriente, type Textos,
} from "./constantes";
import { leerRacion } from "./calculo";

export type Fila = Record<string, unknown>;

export function leerLibro(datos: ArrayBuffer) {
  const libro = XLSX.read(datos, { type: "array", cellDates: true });
  return libro;
}

export function hojasDe(libro: XLSX.WorkBook) {
  return libro.SheetNames.map((nombre) => {
    const filas = XLSX.utils.sheet_to_json<Fila>(libro.Sheets[nombre], { defval: "" });
    const cabeceras = filas.length ? Object.keys(filas[0]) : [];
    return { nombre, cabeceras, total: filas.length, muestra: filas.slice(0, 5) };
  });
}

export function filasDe(libro: XLSX.WorkBook, hoja: string): Fila[] {
  const h = libro.Sheets[hoja];
  if (!h) throw new Error(`El archivo no tiene la hoja «${hoja}».`);
  return XLSX.utils.sheet_to_json<Fila>(h, { defval: "" });
}

// ---------- Campos que se pueden importar ----------

export interface CampoImportable {
  clave: string;
  etiqueta: string;
  grupo: "Datos" | "Alérgenos" | "Dietas" | "Nutrición" | "Idiomas";
  sinonimos: string[];
}

const ALG_SINONIMOS: Record<Alergeno, string[]> = {
  gluten: ["gluten", "cereales con gluten"], crustaceos: ["crustaceos", "crustaceo"], huevo: ["huevo", "huevos", "egg", "ei"],
  pescado: ["pescado", "fish", "fisch"], cacahuete: ["cacahuete", "cacahuetes", "peanut", "erdnuss"],
  soja: ["soja", "soy"], lacteos: ["lacteos", "leche", "lactosa", "milk", "milch"],
  frutos_cascara: ["frutos cascara", "frutos de cascara", "frutos secos", "nuts", "schalenfruchte"],
  apio: ["apio", "celery", "sellerie"], mostaza: ["mostaza", "mustard", "senf"], sesamo: ["sesamo", "sesame", "sesam"],
  sulfitos: ["sulfitos", "sulfites", "dioxido de azufre"], altramuces: ["altramuces", "lupine", "lupinen"],
  moluscos: ["moluscos", "molluscs", "weichtiere"],
};
const NUT_SINONIMOS: Record<Nutriente, string[]> = {
  kcal: ["kcal", "energia", "calorias", "energia kcal", "energie", "energie kcal", "brennwert", "kalorien", "energy", "energy kcal"], proteinas: ["proteinas", "proteina", "eiweiss", "protein"],
  hidratos: ["hidratos", "hidratos de carbono", "carbohidratos", "kohlenhydrate"],
  azucares: ["azucares", "azucar", "zucker", "sugars", "davon zucker"],
  grasas: ["grasas", "grasa", "fett", "fat"], saturadas: ["saturadas", "grasas saturadas", "gesattigte fettsauren", "saturates"],
  sal: ["sal", "salz", "salt"],
};

export const CAMPOS: CampoImportable[] = [
  { clave: "nombre", etiqueta: "Nombre (obligatorio)", grupo: "Datos", sinonimos: ["nombre", "nombre es", "descripcion articulo", "articulo", "producto", "name", "bezeichnung", "artikel"] },
  { clave: "codigo", etiqueta: "Código interno", grupo: "Datos", sinonimos: ["codigo", "id", "referencia", "ref", "artikelnummer", "art nr"] },
  { clave: "ean", etiqueta: "EAN / código de barras", grupo: "Datos", sinonimos: ["ean", "codigo de barras", "gtin", "barcode"] },
  { clave: "marca", etiqueta: "Marca", grupo: "Datos", sinonimos: ["marca", "brand", "marke", "hersteller"] },
  { clave: "proveedor", etiqueta: "Proveedor", grupo: "Datos", sinonimos: ["proveedor", "supplier", "lieferant"] },
  { clave: "refProveedor", etiqueta: "Ref. del proveedor", grupo: "Datos", sinonimos: ["ref proveedor", "referencia proveedor", "codigo proveedor"] },
  { clave: "gramaje", etiqueta: "Gramaje por unidad (g/ml)", grupo: "Datos", sinonimos: ["gramaje", "peso", "peso unidad", "contenido", "gewicht", "inhalt"] },
  { clave: "formato", etiqueta: "Formato / unidad de venta", grupo: "Datos", sinonimos: ["formato", "unidad de venta", "envase", "verpackung", "presentacion"] },
  { clave: "vidaUtilDias", etiqueta: "Vida útil (días)", grupo: "Datos", sinonimos: ["vida util", "vida util dias", "caducidad dias", "haltbarkeit"] },
  { clave: "conservacion", etiqueta: "Conservación", grupo: "Datos", sinonimos: ["conservacion", "lagerung", "almacenamiento"] },
  { clave: "ingredientes", etiqueta: "Ingredientes", grupo: "Datos", sinonimos: ["ingredientes", "zutaten", "ingredients"] },
  { clave: "categoria", etiqueta: "Categoría (clave)", grupo: "Datos", sinonimos: ["categoria", "category", "familia"] },
  { clave: "fotoUrl", etiqueta: "Foto (enlace)", grupo: "Datos", sinonimos: ["foto", "foto url", "imagen", "image", "bild"] },
  { clave: "fichaUrl", etiqueta: "Ficha técnica (enlace)", grupo: "Datos", sinonimos: ["ficha", "ficha tecnica", "enlace", "url", "link"] },
  { clave: "activo", etiqueta: "Activo (SI/NO)", grupo: "Datos", sinonimos: ["activo"] },
  ...ALERGENOS.map((a) => ({ clave: `alg:${a}`, etiqueta: a, grupo: "Alérgenos" as const, sinonimos: ALG_SINONIMOS[a] })),
  { clave: "carneOPescado", etiqueta: "Carne o pescado (SI/NO)", grupo: "Dietas", sinonimos: ["carne o pescado", "carne_o_pescado"] },
  { clave: "cerdo", etiqueta: "Cerdo (SI/NO)", grupo: "Dietas", sinonimos: ["cerdo", "pork"] },
  { clave: "otroOrigenAnimal", etiqueta: "Otro origen animal (SI/NO)", grupo: "Dietas", sinonimos: ["otro origen animal", "otro_origen_animal"] },
  ...NUTRIENTES.map((n) => ({ clave: `nut:${n}`, etiqueta: n, grupo: "Nutrición" as const, sinonimos: NUT_SINONIMOS[n] })),
  ...IDIOMAS.filter((l) => l !== "es").map((l) => ({ clave: `nom:${l}`, etiqueta: `Nombre (${l})`, grupo: "Idiomas" as const, sinonimos: [`nombre ${l}`] })),
  ...IDIOMAS.map((l) => ({ clave: `des:${l}`, etiqueta: `Descripción (${l})`, grupo: "Idiomas" as const, sinonimos: [`descripcion ${l}`] })),
];

/** «Proteínas (g)» → «proteinas g»: sin acentos, sin signos, en minúsculas. */
export function normalizar(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/** Columna → campo, por coincidencia exacta del título normalizado con algún sinónimo. */
export function sugerirMapeo(cabeceras: string[]): Record<string, string> {
  const mapeo: Record<string, string> = {};
  const usados = new Set<string>();
  for (const c of cabeceras) {
    const n = normalizar(c);
    const sinUnidad = n.replace(/\b(g|mg|kcal|kj|100g|por 100 g|por racion)\b/g, "").trim();
    const campo = CAMPOS.find((f) => !usados.has(f.clave) && (f.sinonimos.includes(n) || f.sinonimos.includes(sinUnidad) || normalizar(f.clave) === n));
    if (campo) { mapeo[c] = campo.clave; usados.add(campo.clave); }
  }
  return mapeo;
}

// ---------- Lectura de valores ----------

export function numero(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v ?? "").trim().replace(/\s/g, "").replace(",", ".").replace(/[^0-9.\-]/g, "");
  if (!s) return null;
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : null;
}

function siNo(v: unknown): boolean | null {
  const s = normalizar(String(v ?? ""));
  if (!s) return null;
  if (["si", "s", "x", "1", "true", "yes", "ja", "verdadero"].includes(s)) return true;
  if (["no", "n", "0", "false", "nein", "falso", "-"].includes(s)) return false;
  return null;
}

/** Celda de alérgeno → X, T, vacío, o «desconocido» (se avisa, no se ignora). */
export function nivelAlergeno(v: unknown): "X" | "T" | "" | null {
  const s = normalizar(String(v ?? ""));
  if (!s || ["no", "n", "0", "-", "false", "nein"].includes(s)) return "";
  if (["x", "si", "s", "1", "true", "contiene", "yes", "ja", "c"].includes(s)) return "X";
  if (["t", "trazas", "traza", "puede contener", "spuren", "traces", "kann enthalten"].includes(s)) return "T";
  return null;
}

const txt = (v: unknown) => {
  const s = v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? "").trim();
  return s || null;
};

// ---------- Importación de artículos ----------

export interface OpcionesImportacion {
  /** Cómo reconocer un artículo que ya existe. */
  clave: "ean" | "codigo" | "nombre_marca";
  /** crear_actualizar: actualiza lo que exista; solo_crear: no toca lo existente. */
  modo: "crear_actualizar" | "solo_crear";
  nutricionPor: BaseNutricion;
  proveedor?: string | null;
  hotelId?: number | null;
}

export interface ResultadoImportacion {
  creados: number;
  actualizados: number;
  saltados: number;
  avisos: string[];
  ids: number[];
}

type NuevoArticulo = typeof articulos.$inferInsert;

/** Convierte una fila en datos de artículo según el mapeo. Devuelve también los avisos de esa fila. */
export function filaAArticulo(fila: Fila, mapeo: Record<string, string>, numFila: number, cats: Map<string, number>) {
  const avisos: string[] = [];
  const a: NuevoArticulo & { nombre: string } = { nombre: "" };
  const alergenos: MapaAlergenos = {};
  const nutricion: Nutricion = {};
  const nombres: Textos = {};
  const descripciones: Textos = {};
  const extra: Record<string, string> = {};
  let hayAlergenos = false;

  for (const [col, campo] of Object.entries(mapeo)) {
    if (!campo) continue;
    const v = fila[col];
    if (campo.startsWith("alg:")) {
      hayAlergenos = true;
      const n = nivelAlergeno(v);
      if (n === null) avisos.push(`Fila ${numFila}: «${String(v)}» en la columna ${col} no se entiende como alérgeno (usa X, T o vacío). Se ha marcado como CONTIENE por seguridad.`);
      const nivel = n === null ? "X" : n;
      if (nivel) alergenos[campo.slice(4) as Alergeno] = nivel;
    } else if (campo.startsWith("nut:")) {
      const n = numero(v);
      if (n !== null) nutricion[campo.slice(4) as Nutriente] = n;
    } else if (campo.startsWith("nom:")) {
      const s = txt(v); if (s) nombres[campo.slice(4) as keyof Textos] = s;
    } else if (campo.startsWith("des:")) {
      const s = txt(v); if (s) descripciones[campo.slice(4) as keyof Textos] = s;
    } else if (campo === "gramaje") {
      a.gramaje = numero(v);
      if (/ml|l\b/i.test(String(v))) a.unidad = "ml";
    } else if (campo === "vidaUtilDias") {
      const n = numero(v); a.vidaUtilDias = n === null ? null : Math.round(n);
    } else if (["carneOPescado", "cerdo", "otroOrigenAnimal", "activo"].includes(campo)) {
      const b = siNo(v);
      if (b !== null) (a as Record<string, unknown>)[campo] = b;
    } else if (campo === "categoria") {
      const s = txt(v);
      if (s) {
        const id = cats.get(normalizar(s).replace(/ /g, "_")) ?? cats.get(s);
        if (id) a.categoriaId = id; else extra["categoria"] = s;
      }
    } else if (campo === "extra") {
      const s = txt(v); if (s) extra[col] = s;
    } else {
      (a as Record<string, unknown>)[campo] = txt(v);
    }
  }
  a.nombre = String(a.nombre ?? "").trim();
  if (a.nombre) nombres.es = nombres.es || a.nombre;
  if (hayAlergenos) a.alergenos = alergenos;
  if (Object.keys(nutricion).length) a.nutricion = nutricion;
  if (Object.keys(nombres).length) a.nombres = nombres;
  if (Object.keys(descripciones).length) a.descripciones = descripciones;
  if (Object.keys(extra).length) a.extra = extra;
  return { articulo: a, avisos };
}

function claveDe(a: { ean?: string | null; codigo?: string | null; nombre?: string; marca?: string | null }, tipo: OpcionesImportacion["clave"]) {
  if (tipo === "ean") return a.ean ? String(a.ean).replace(/\D/g, "") : null;
  if (tipo === "codigo") return a.codigo ? String(a.codigo).trim() : null;
  return a.nombre ? `${normalizar(a.nombre)}|${normalizar(a.marca ?? "")}` : null;
}

export async function importarArticulos(filas: Fila[], mapeo: Record<string, string>, op: OpcionesImportacion): Promise<ResultadoImportacion> {
  if (!Object.values(mapeo).includes("nombre")) throw new Error("Falta indicar qué columna es el nombre.");
  const cats = new Map((await db.select().from(categorias)).map((c) => [c.clave, c.id]));
  const hotelId = op.hotelId ?? null;
  const existentes = await db.select({ id: articulos.id, ean: articulos.ean, codigo: articulos.codigo, nombre: articulos.nombre, marca: articulos.marca })
    .from(articulos).where(hotelId === null ? isNull(articulos.hotelId) : eq(articulos.hotelId, hotelId));
  const indice = new Map<string, number>();
  for (const e of existentes) { const k = claveDe(e, op.clave); if (k) indice.set(k, e.id); }

  const r: ResultadoImportacion = { creados: 0, actualizados: 0, saltados: 0, avisos: [], ids: [] };
  const nuevos: NuevoArticulo[] = [];
  const actualizar: { id: number; datos: Partial<NuevoArticulo> }[] = [];
  const vistosEnArchivo = new Set<string>();

  filas.forEach((fila, i) => {
    const numFila = i + 2; // +1 por la cabecera, +1 porque Excel empieza en 1
    const { articulo, avisos } = filaAArticulo(fila, mapeo, numFila, cats);
    r.avisos.push(...avisos);
    if (!articulo.nombre) { r.saltados++; return; }
    // Lo importado nunca entra verificado: lo confirma cocina con la ficha del proveedor
    articulo.verificado = false;
    articulo.verificadoPor = null;
    articulo.verificadoEn = null;
    articulo.nutricionPor = articulo.nutricionPor ?? op.nutricionPor;
    if (op.proveedor && !articulo.proveedor) articulo.proveedor = op.proveedor;
    articulo.hotelId = hotelId;
    const k = claveDe(articulo, op.clave);
    if (k && vistosEnArchivo.has(k)) {
      r.avisos.push(`Fila ${numFila}: «${articulo.nombre}» está repetido en el archivo; se usa la primera aparición.`);
      r.saltados++; return;
    }
    if (k) vistosEnArchivo.add(k);
    const id = k ? indice.get(k) : undefined;
    if (id) {
      if (op.modo === "solo_crear") { r.saltados++; return; }
      const { hotelId: _h, ...datos } = articulo;
      actualizar.push({ id, datos: { ...datos, actualizado: new Date() } });
    } else {
      nuevos.push(articulo);
    }
  });

  // Altas en tandas de 300 para no pasarse del tamaño de una consulta
  for (let i = 0; i < nuevos.length; i += 300) {
    const ids = await db.insert(articulos).values(nuevos.slice(i, i + 300)).returning({ id: articulos.id });
    r.ids.push(...ids.map((x) => x.id));
    r.creados += ids.length;
  }
  for (let i = 0; i < actualizar.length; i += 50) {
    const tanda = actualizar.slice(i, i + 50);
    const consultas = tanda.map((u) => db.update(articulos).set(u.datos).where(eq(articulos.id, u.id)));
    await db.batch(consultas as [typeof consultas[0], ...typeof consultas]);
    r.ids.push(...tanda.map((u) => u.id));
    r.actualizados += tanda.length;
  }
  return r;
}

// ---------- Excel antiguo de la web del buffet ----------

/** ¿Es el Excel de la web antigua (pestañas Productos y Categorias, columna racion)? */
export function esExcelBuffet(libro: XLSX.WorkBook) {
  if (!libro.SheetNames.includes("Productos")) return false;
  const filas = filasDe(libro, "Productos");
  return filas.length > 0 && "racion" in filas[0] && "nombre_es" in filas[0];
}

/**
 * Importa el Excel de la web antigua:
 *  - categorías (con sus nombres en todos los idiomas),
 *  - un artículo por producto (valores nutricionales pasados de «por ración» a «por 100 g/ml» o «por unidad»),
 *  - un menú con todos los productos activos, con su ración,
 *  - y, si se indica, un hotel con ese menú asignado.
 * Si se vuelve a importar, actualiza los artículos por su código (el id del Excel).
 */
export async function importarExcelBuffet(libro: XLSX.WorkBook, op: {
  menuNombre: string; hotel?: { nombre: string; slug: string } | null; prefijoCodigo: string; fotos?: Map<string, string>;
}) {
  const avisos: string[] = [];
  // Categorías
  const filasCat = libro.SheetNames.includes("Categorias") ? filasDe(libro, "Categorias") : [];
  const ICONOS: Record<string, string> = { showcooking: "🍳", tes: "🫖", azucar: "🍬", cafe: "☕", panaderia: "🥖", bolleria: "🥐", galletas: "🍪", bizcochos: "🍰", untables: "🍯", embutidos: "🥓", quesos: "🧀", ensalada: "🥗", salsas: "🥫", yogures: "🥛", cereales: "🥣", frutos_secos: "🥜", semillas: "🌻", fruta: "🍎", fruta_cortada: "🍉", calientes: "🥘" };
  for (const [i, c] of filasCat.entries()) {
    const clave = String(c.clave ?? "").trim();
    if (!clave) continue;
    const nombres: Textos = {};
    for (const l of IDIOMAS) { const s = txt(c[l]); if (s) nombres[l] = s; }
    await db.insert(categorias).values({ clave, nombres, icono: ICONOS[clave] ?? "🍽️", orden: (i + 1) * 10 })
      .onConflictDoUpdate({ target: categorias.clave, set: { nombres, orden: (i + 1) * 10 } });
  }
  const cats = new Map((await db.select().from(categorias)).map((c) => [c.clave, c.id]));

  const productos = filasDe(libro, "Productos").filter((p) => String(p.id ?? "").trim() !== "");
  const codigos = productos.map((p) => `${op.prefijoCodigo}${String(p.id).trim().padStart(3, "0")}`);
  const previos = new Map((codigos.length ? await db.select({ id: articulos.id, codigo: articulos.codigo }).from(articulos)
    .where(and(isNull(articulos.hotelId), inArray(articulos.codigo, codigos))) : []).map((a) => [a.codigo!, a.id]));

  const lineas: { articuloId: number; categoriaId: number | null; racionTexto: string; cantidad: number | null; unidad: "g" | "ml" | "ud" | null; activo: boolean }[] = [];
  for (const p of productos) {
    const codigo = `${op.prefijoCodigo}${String(p.id).trim().padStart(3, "0")}`;
    const racionTexto = String(p.racion ?? "").trim();
    const rac = leerRacion(racionTexto);
    const alergenos: MapaAlergenos = {};
    for (const a of ALERGENOS) {
      const n = nivelAlergeno(p[a]);
      if (n === null) { avisos.push(`Producto ${p.id} (${p.nombre_es}): «${p[a]}» en ${a} no se entiende; marcado como CONTIENE.`); alergenos[a] = "X"; }
      else if (n) alergenos[a] = n;
    }
    // Los valores del Excel son POR RACIÓN: se pasan a la base que permita recalcularlos
    let nutricionPor: BaseNutricion = "ud";
    let divisor = 1;
    let gramaje: number | null = null;
    let unidad: "g" | "ml" = "g";
    let cantidad: number | null = 1;
    let uRacion: "g" | "ml" | "ud" = "ud";
    if (rac && rac.unidad !== "ud") {
      // «30 g», «1 taza (200 ml)»: valores por 100 g/ml
      nutricionPor = rac.unidad === "ml" ? "ml100" : "g100"; unidad = rac.unidad; divisor = rac.cantidad / 100;
      cantidad = rac.cantidad; uRacion = rac.unidad;
    } else if (rac && rac.gramaje) {
      // «1 ud (60 g)»: valores por 100 g y gramaje por unidad
      nutricionPor = "g100"; gramaje = rac.gramaje; divisor = (rac.cantidad * rac.gramaje) / 100;
      cantidad = rac.cantidad; uRacion = "ud";
      if (/ml/.test(racionTexto)) { unidad = "ml"; nutricionPor = "ml100"; }
    } else if (rac) {
      // «2 huevos», «1 rodaja»: valores por unidad
      nutricionPor = "ud"; divisor = rac.cantidad; cantidad = rac.cantidad; uRacion = "ud";
    } else {
      avisos.push(`Producto ${p.id} (${p.nombre_es}): sin ración; los valores se guardan por unidad.`);
    }
    const nutricion: Nutricion = {};
    for (const n of NUTRIENTES) {
      const v = numero(p[n]);
      if (v !== null) nutricion[n] = Math.round((v / (divisor || 1)) * 100) / 100;
    }
    const nombres: Textos = {}, descripciones: Textos = {};
    for (const l of IDIOMAS) {
      const nn = txt(p[`nombre_${l}`]); if (nn) nombres[l] = nn;
      const dd = txt(p[`descripcion_${l}`]); if (dd) descripciones[l] = dd;
    }
    const categoriaId = cats.get(String(p.categoria ?? "").trim()) ?? null;
    const foto = op.fotos?.get(String(p.foto || "").trim()) ?? op.fotos?.get(`${String(p.id).trim().padStart(3, "0")}.jpg`) ?? null;
    const datos = {
      codigo, nombre: String(p.nombre_es ?? "").trim() || codigo, nombres, descripciones, alergenos,
      carneOPescado: siNo(p.carne_o_pescado) ?? false, cerdo: siNo(p.cerdo) ?? false, otroOrigenAnimal: siNo(p.otro_origen_animal) ?? false,
      nutricionPor, nutricion, gramaje, unidad, categoriaId,
      verificado: siNo(p.verificado) ?? false, activo: true, actualizado: new Date(),
      ...(foto ? { fotoUrl: foto } : {}),
    };
    let id = previos.get(codigo);
    if (id) await db.update(articulos).set(datos).where(eq(articulos.id, id));
    else [{ id }] = await db.insert(articulos).values(datos).returning({ id: articulos.id });
    lineas.push({ articuloId: id!, categoriaId, racionTexto, cantidad, unidad: uRacion, activo: String(p.activo ?? "").trim().toUpperCase() !== "NO" });
  }

  // Menú (se rehace con las líneas del Excel si ya existía con el mismo nombre)
  let [menu] = await db.select().from(menus).where(and(eq(menus.nombre, op.menuNombre), isNull(menus.hotelId))).limit(1);
  if (!menu) [menu] = await db.insert(menus).values({ nombre: op.menuNombre, descripcion: "Importado del Excel de la web" }).returning();
  else {
    await db.delete(menuItems).where(eq(menuItems.menuId, menu.id));
    await db.update(menus).set({ actualizado: new Date() }).where(eq(menus.id, menu.id));
  }
  const activos = lineas.filter((l) => l.activo);
  if (activos.length) {
    await db.insert(menuItems).values(activos.map((l, i) => ({
      menuId: menu.id, articuloId: l.articuloId, categoriaId: l.categoriaId, racionTexto: l.racionTexto,
      racionCantidad: l.cantidad, racionUnidad: l.unidad, orden: i,
    })));
  }

  // Hotel
  let hotelId: number | null = null;
  if (op.hotel) {
    const filasTx = libro.SheetNames.includes("Textos") ? filasDe(libro, "Textos") : [];
    const tx = (k: string) => {
      const f = filasTx.find((r) => String(r.clave).trim() === k);
      const t: Textos = {};
      if (f) for (const l of IDIOMAS) { const s = txt(f[l]); if (s) t[l] = s; }
      return t;
    };
    let [h] = await db.select().from(hoteles).where(eq(hoteles.slug, op.hotel.slug)).limit(1);
    if (!h) [h] = await db.insert(hoteles).values({ slug: op.hotel.slug, nombre: op.hotel.nombre, textos: { titulo: tx("titulo"), subtitulo: tx("subtitulo") } }).returning();
    hotelId = h.id;
    await db.insert(hotelMenus).values({ hotelId: h.id, menuId: menu.id }).onConflictDoNothing();
  }
  return { articulos: lineas.length, enMenu: activos.length, menuId: menu.id, hotelId, avisos };
}
