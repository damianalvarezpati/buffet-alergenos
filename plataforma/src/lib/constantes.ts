// Constantes compartidas por toda la plataforma.

/** Idiomas de la carta pública, en el orden en que se muestran. */
export const IDIOMAS = ["es", "en", "de", "fr", "it", "he", "ru", "zh", "ro", "cs"] as const;
export type Idioma = (typeof IDIOMAS)[number];
export const NOMBRE_IDIOMA: Record<Idioma, string> = {
  es: "Español", en: "Inglés", de: "Alemán", fr: "Francés", it: "Italiano",
  he: "Hebreo", ru: "Ruso", zh: "Chino", ro: "Rumano", cs: "Checo",
};

/** Los 14 alérgenos de declaración obligatoria en la UE (Reglamento 1169/2011). */
export const ALERGENOS = [
  "gluten", "crustaceos", "huevo", "pescado", "cacahuete", "soja", "lacteos",
  "frutos_cascara", "apio", "mostaza", "sesamo", "sulfitos", "altramuces", "moluscos",
] as const;
export type Alergeno = (typeof ALERGENOS)[number];
export const NOMBRE_ALERGENO: Record<Alergeno, string> = {
  gluten: "Gluten", crustaceos: "Crustáceos", huevo: "Huevo", pescado: "Pescado",
  cacahuete: "Cacahuete", soja: "Soja", lacteos: "Lácteos", frutos_cascara: "Frutos de cáscara",
  apio: "Apio", mostaza: "Mostaza", sesamo: "Sésamo", sulfitos: "Sulfitos",
  altramuces: "Altramuces", moluscos: "Moluscos",
};
/** Color de cada alérgeno: el mismo que usa la carta pública. */
export const COLOR_ALERGENO: Record<Alergeno, string> = {
  gluten: "#E0A93A", crustaceos: "#DF6A42", huevo: "#E99E4A", pescado: "#3E9C95",
  cacahuete: "#B08D69", soja: "#7DB563", lacteos: "#4FB0E2", frutos_cascara: "#A9845F",
  apio: "#7DB563", mostaza: "#E99E4A", sesamo: "#3E9C95", sulfitos: "#4FB0E2",
  altramuces: "#E0A93A", moluscos: "#DF6A42",
};

/** X = contiene · T = puede contener trazas. Si no aparece, no contiene. */
export type NivelAlergeno = "X" | "T";
export type MapaAlergenos = Partial<Record<Alergeno, NivelAlergeno>>;

/** Valores nutricionales que se guardan y se muestran. */
export const NUTRIENTES = ["kcal", "proteinas", "hidratos", "azucares", "grasas", "saturadas", "sal"] as const;
export type Nutriente = (typeof NUTRIENTES)[number];
export type Nutricion = Partial<Record<Nutriente, number>>;
export const NOMBRE_NUTRIENTE: Record<Nutriente, string> = {
  kcal: "Kcal", proteinas: "Proteínas (g)", hidratos: "Hidratos (g)", azucares: "Azúcares (g)",
  grasas: "Grasas (g)", saturadas: "Saturadas (g)", sal: "Sal (g)",
};

/** Base de los valores nutricionales de un ingrediente. */
export type BaseNutricion = "g100" | "ml100" | "ud";
export const NOMBRE_BASE: Record<BaseNutricion, string> = {
  g100: "por 100 g", ml100: "por 100 ml", ud: "por unidad",
};
/** Unidad de una cantidad (ración, ingrediente de un plato). */
export type Unidad = "g" | "ml" | "ud";

export type Textos = Partial<Record<Idioma, string>>;
