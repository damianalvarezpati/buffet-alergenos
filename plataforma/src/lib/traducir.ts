// Traducción automática de nombres y descripciones a los 10 idiomas de la carta.
// Usa la API de Claude con la clave ANTHROPIC_API_KEY. Si no está configurada,
// la plataforma sigue funcionando: solo deja los idiomas vacíos (la carta muestra el inglés o el español).
import "server-only";
import { IDIOMAS, type Idioma, type Textos } from "./constantes";

const MODELO = "claude-haiku-5-5";

export function traduccionDisponible() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

/**
 * Rellena los idiomas vacíos de cada texto partiendo del español (o del primero que haya).
 * Devuelve los mismos objetos completados; nunca sobrescribe una traducción existente.
 */
export async function completarTraducciones(textos: Textos[]): Promise<Textos[]> {
  const pendientes = textos
    .map((t, i) => ({ i, origen: t.es || t.en || Object.values(t).find(Boolean) || "", faltan: IDIOMAS.filter((l) => !t[l]?.trim()) }))
    .filter((p) => p.origen && p.faltan.length);
  if (!pendientes.length) return textos;
  if (!traduccionDisponible()) throw new Error("La traducción automática no está configurada (falta ANTHROPIC_API_KEY).");

  const lista = pendientes.map((p, n) => `${n}. ${p.origen}`).join("\n");
  const prompt =
    `Traduce estos textos de la carta de un buffet de hotel. Son nombres de productos o descripciones breves.\n` +
    `Idiomas: ${IDIOMAS.join(", ")} (he = hebreo en escritura hebrea, zh = chino simplificado; ro y cs con sus acentos).\n` +
    `Mantén marcas y nombres propios. Tono breve y propio de un menú de hotel.\n` +
    `Responde SOLO con JSON: un array con un objeto por texto, en el mismo orden, con las claves ${IDIOMAS.join(", ")}.\n\n${lista}`;

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY!,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({ model: MODELO, max_tokens: 8000, messages: [{ role: "user", content: prompt }] }),
  });
  if (!r.ok) throw new Error(`La traducción automática ha fallado (${r.status}): ${(await r.text()).slice(0, 200)}`);
  const cuerpo = (await r.json()) as { content: { type: string; text?: string }[] };
  const texto = cuerpo.content.find((c) => c.type === "text")?.text ?? "";
  const json = texto.slice(texto.indexOf("["), texto.lastIndexOf("]") + 1);
  let resultado: Partial<Record<Idioma, string>>[];
  try {
    resultado = JSON.parse(json);
  } catch {
    throw new Error("La traducción automática ha devuelto una respuesta que no se puede leer. Prueba otra vez.");
  }

  const salida = textos.map((t) => ({ ...t }));
  pendientes.forEach((p, n) => {
    const tr = resultado[n] ?? {};
    for (const l of p.faltan) {
      const v = tr[l]?.trim();
      if (v) salida[p.i][l] = v;
    }
  });
  return salida;
}
