// Carga el Excel LMIV de Transgourmet (alérgenos, ingredientes, valores nutricionales y foto)
// como ingredientes del catálogo central.
//
// Uso: npm run cargar:transgourmet -- /ruta/al/archivo.XLS [--sin-fotos]
//
// - Solo entra la comida (grupos de mercancía < 2400): guantes, menaje y limpieza se quedan fuera.
// - Se puede repetir: actualiza por número de artículo (codigo «TG-<nº>») en vez de duplicar.
//   Los artículos que cocina ya ha verificado NO se tocan.
// - Todo entra SIN VERIFICAR: cocina tiene que confirmarlo.
// - Si el fabricante no ha mandado alérgenos, el artículo queda marcado en «extra.aviso».
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync } from "node:fs";
import { put } from "@vercel/blob";
import sharp from "sharp";
import * as XLSX from "xlsx";
import { and, eq, isNull } from "drizzle-orm";
import type { MapaAlergenos, Nutricion, BaseNutricion } from "../src/lib/constantes";

type Fila = Record<string, string | number>;

/** Columna del Excel de Transgourmet → clave de alérgeno de la plataforma. */
const COLUMNA_ALERGENO = {
  Glutenhaltige_Getreide: "gluten", Krebstiere: "crustaceos", Eier: "huevo", Fische: "pescado",
  Erdnuesse: "cacahuete", Sojabohnen: "soja", Milch: "lacteos", Schalenfruechte: "frutos_cascara",
  Sellerie: "apio", Senf: "mostaza", Sesamsamen: "sesamo", Schwefeldioxid: "sulfitos",
  Lupinen: "altramuces", Weichtiere: "moluscos",
} as const;

const COLUMNA_NUTRIENTE = {
  Energiegehalt_kcal: "kcal", Eiweiss: "proteinas", Kohlenhydratgehalt: "hidratos", Zucker: "azucares",
  Fettgehalt: "grasas", gesaettigte_Fettsaeuren: "saturadas", Gesamt_Kochsalz: "sal",
} as const;

/** Familias (para el Excel de compras y para filtrar): grupo de mercancía de Transgourmet → familia. */
const FAMILIAS: Record<string, number[]> = {
  "Panadería y bollería": [2020, 2023, 2031, 2042, 2150],
  "Leche y bebidas vegetales": [2062, 2063],
  "Nata, mantequilla y margarina": [2064, 2065, 2066, 2067],
  "Yogures y postres": [2068, 2069, 2070, 2160],
  "Quesos": [2071, 2072, 2073, 2074],
  "Huevos": [2080, 2081, 2083],
  "Carne y aves": [2092, 2095, 2120, 2151, 2174],
  "Embutidos y fiambres": [2110, 2111, 2113, 2115, 2116, 2117],
  "Pescado y marisco": [2154, 2187],
  "Fruta y verdura": [2012, 2135, 2140, 2141, 2142, 2155, 2156, 2168],
  "Patatas y purés": [2145, 2157, 2212],
  "Platos preparados, ensaladas y snacks": [2002, 2005, 2006, 2008, 2009, 2011, 2013, 2158, 2162, 2163, 2170, 2173],
  "Alternativas vegetales (tofu, soja)": [2014],
  "Salsas, aliños y dips": [2004, 2015, 2165, 2190, 2234, 2235, 2236],
  "Especias, sal y condimentos secos": [2213, 2232, 2233],
  "Aceites y vinagres": [2230, 2231, 2237],
  "Conservas": [2180, 2182, 2183, 2184, 2188, 2191],
  "Mermeladas, miel y cremas de untar": [2194, 2195, 2196, 2197],
  "Arroz, pasta, harinas y legumbres": [2210, 2211, 2215, 2218],
  "Frutos secos y semillas": [2214, 2216, 2291],
  "Azúcar y repostería": [2056, 2217, 2238, 2240, 2242],
  "Cereales de desayuno": [2260],
  "Dulces, galletas y snacks": [2198, 2271, 2275, 2276, 2277, 2280, 2281, 2282, 2288, 2290, 2292],
  "Café, té y cacao": [2250, 2252],
  "Bebidas sin alcohol y hielo": [2159, 2340, 2342, 2345, 2346, 2351, 2370],
  "Bebidas alcohólicas": [2371, 2372, 2375],
};
const FAMILIA_DE = new Map(Object.entries(FAMILIAS).flatMap(([f, cs]) => cs.map((c) => [c, f] as const)));
const FAMILIAS_CARNE = new Set(["Carne y aves", "Embutidos y fiambres", "Pescado y marisco"]);

const SIN_DATOS = "keine Informationen vorhanden";
// Palabras que delatan carne o pescado en los ingredientes («Kokosnussfleisch» no cuenta).
const RE_CARNE = /(?<!nuss)fleisch|hähnchen|huhn|geflügel|pute|rind(?!e)|schwein|kalb|lamm|ente\b|speck|schinken|wurst|salami|bacon|fisch|lachs|thunfisch|kabeljau|dorade|garnele|sardell|anchovi/i;
const RE_CERDO = /schwein|speck|schinken|bacon|schmalz|serrano|chorizo|salami/i;

const texto = (v: unknown) => String(v ?? "").trim();
const redondear = (n: number) => Math.round(n * 10) / 10;

function convertir(f: Fila) {
  const num = texto(f.Artikelnummer);
  const familia = FAMILIA_DE.get(Number(f.Warengruppe)) ?? "Otros alimentos";

  // Alérgenos: enthalten → X · Spuren möglich → T · nicht enthalten → nada
  const alergenos: MapaAlergenos = {};
  let sinDatos = 0;
  for (const [col, clave] of Object.entries(COLUMNA_ALERGENO)) {
    const v = texto(f[col]);
    if (v === "enthalten") alergenos[clave] = "X";
    else if (v === "Spuren möglich") alergenos[clave] = "T";
    else if (v === SIN_DATOS || v === "") sinDatos++;
  }

  // Valores nutricionales (por 100 g o 100 ml, según diga el propio Excel)
  const nutricion: Nutricion = {};
  for (const [col, clave] of Object.entries(COLUMNA_NUTRIENTE)) {
    const v = f[col];
    if (typeof v === "number" && Number.isFinite(v)) nutricion[clave] = redondear(v);
  }
  const bezug = texto(f.Bezugsgroessen_der_NW);
  const nutricionPor: BaseNutricion = /\d+\s*ml/i.test(bezug) ? "ml100" : "g100";

  // Tamaño de una unidad de compra
  const cant = Number(f.Rezeptmenge);
  const ud = texto(f.Rezeptmenge_Einheit);
  const unidad: "g" | "ml" = ud === "LT" ? "ml" : "g";
  const gramaje = Number.isFinite(cant) && cant > 0 && (ud === "LT" || ud === "KG") ? Math.round(cant * 1000) : null;

  // Dietas. Ante la duda, lo prudente: no vegano / con origen animal.
  const zusatz = texto(f.Zusatzbezeichnung);
  const ingredientes = texto(f.Zutatenverzeichnis);
  const vegano = /vegan/i.test(zusatz);
  const vegetariano = vegano || /veg(t|etar)/i.test(zusatz) || texto(f.vegetarische_Produkte) === "ja";
  const carneOPescado = !vegetariano && (FAMILIAS_CARNE.has(familia) || RE_CARNE.test(ingredientes) || RE_CARNE.test(texto(f.Bezeichnung_des_Lebensmittel)));
  const cerdo = carneOPescado && (RE_CERDO.test(ingredientes) || RE_CERDO.test(texto(f.Bezeichnung_lang)));
  const otroOrigenAnimal = !vegano;

  const extra: Record<string, string> = { familia, grupo_transgourmet: texto(f.Warengruppe) };
  const fabricante = texto(f.Lieferantenname);
  if (fabricante) extra.fabricante = fabricante;
  if (zusatz) extra.etiquetas = zusatz;
  if (bezug) extra.base_nutricional = bezug;
  if (sinDatos === 14) extra.aviso = "El fabricante no ha enviado datos de alérgenos: pedirlos antes de usar este artículo.";
  else if (sinDatos > 0) extra.aviso = `${sinDatos === 1 ? "Falta el dato de 1 alérgeno" : `Faltan datos de ${sinDatos} alérgenos`}: revisar con la ficha del fabricante.`;
  if (Object.keys(nutricion).length === 0) extra.aviso_nutricion = "Sin valores nutricionales del fabricante.";

  const nombre = texto(f.Bezeichnung_lang) || texto(f.Bezeichnung);
  return {
    num, fotoOrigen: texto(f.Produktfoto_Link),
    valores: {
      codigo: `TG-${num}`, nombre,
      nombres: { de: nombre }, descripciones: texto(f.Bezeichnung_des_Lebensmittel) ? { de: texto(f.Bezeichnung_des_Lebensmittel) } : {},
      proveedor: "Transgourmet", refProveedor: num,
      gramaje, unidad, formato: texto(f.Nettofuellmenge) || null,
      conservacion: texto(f.Aufbewahrung_und_Verwendung) || null,
      ingredientes: ingredientes || null, alergenos, carneOPescado, cerdo, otroOrigenAnimal,
      nutricionPor, nutricion, extra, verificado: false,
    },
  };
}

/** Descarga la foto de Transgourmet, la deja en 720 px JPG y la sube al almacén de fotos. */
async function subirFoto(num: string, origen: string): Promise<string | null> {
  try {
    const r = await fetch(origen, { redirect: "follow" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const img = await sharp(Buffer.from(await r.arrayBuffer()))
      .resize(720, 720, { fit: "contain", background: "#ffffff" }).flatten({ background: "#ffffff" })
      .jpeg({ quality: 76 }).toBuffer();
    const b = await put(`fotos/transgourmet/${num}.jpg`, img, { access: "public", allowOverwrite: true, contentType: "image/jpeg" });
    return b.url;
  } catch (e) {
    console.log(`  aviso: foto de ${num} no disponible (${(e as Error).message})`);
    return null;
  }
}

async function main() {
  const ruta = process.argv.slice(2).find((a) => !a.startsWith("--"));
  if (!ruta) throw new Error("Falta la ruta del Excel de Transgourmet.");
  const conFotos = !process.argv.includes("--sin-fotos");
  const { db, articulos } = await import("../src/db");

  const libro = XLSX.read(readFileSync(ruta), { type: "buffer" });
  const filas = XLSX.utils.sheet_to_json<Fila>(libro.Sheets[libro.SheetNames[0]], { defval: "" });
  if (!filas.length || !("Artikelnummer" in filas[0]) || !("Glutenhaltige_Getreide" in filas[0]))
    throw new Error("Este archivo no parece el Excel LMIV de Transgourmet (faltan columnas).");

  // Una fila por artículo (cada uno viene dos veces: caja y unidad) y solo comida
  const unicos = new Map<string, Fila>();
  for (const f of filas) if (Number(f.Warengruppe) < 2400 && !unicos.has(texto(f.Artikelnummer))) unicos.set(texto(f.Artikelnummer), f);
  console.log(`· ${unicos.size} artículos de comida en el archivo`);

  let nuevos = 0, actualizados = 0, fotos = 0, avisos = 0, verificados = 0;
  const lista = [...unicos.values()].map(convertir);
  for (let i = 0; i < lista.length; i += 4) {
    await Promise.all(lista.slice(i, i + 4).map(async ({ num, fotoOrigen, valores }) => {
      if (valores.extra.aviso) avisos++;
      const [ya] = await db.select({ id: articulos.id, fotoUrl: articulos.fotoUrl, verificado: articulos.verificado }).from(articulos)
        .where(and(eq(articulos.codigo, valores.codigo), isNull(articulos.hotelId))).limit(1);
      // Lo que cocina ya ha verificado no se toca: se revisa a mano con la ficha nueva.
      if (ya?.verificado) { verificados++; return; }
      let fotoUrl = ya?.fotoUrl ?? null;
      if (conFotos && !fotoUrl && fotoOrigen) { fotoUrl = await subirFoto(num, fotoOrigen); if (fotoUrl) fotos++; }
      if (ya) {
        await db.update(articulos).set({ ...valores, fotoUrl, actualizado: new Date() }).where(eq(articulos.id, ya.id));
        actualizados++;
      } else {
        await db.insert(articulos).values({ ...valores, fotoUrl });
        nuevos++;
      }
    }));
    if ((i / 4) % 25 === 0) console.log(`  … ${Math.min(i + 4, lista.length)}/${lista.length}`);
  }
  console.log(`✓ ${nuevos} nuevos, ${actualizados} actualizados, ${fotos} fotos subidas, ${avisos} con aviso de alérgenos, ${verificados} verificados sin tocar`);
}

main().catch((e) => { console.error("✗ Error en la carga:", e); process.exit(1); });
