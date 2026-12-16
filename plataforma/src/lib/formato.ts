// Formatos de fecha y número en español (hora de Berlín, donde está el primer hotel).
const ZONA = "Europe/Berlin";

export function fechaHora(d: Date | string) {
  return new Date(d).toLocaleString("es-ES", { timeZone: ZONA, day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fecha(d: Date | string) {
  return new Date(d).toLocaleDateString("es-ES", { timeZone: ZONA });
}

export function num(n: number | null | undefined, decimales = 1) {
  if (n === null || n === undefined || !Number.isFinite(n)) return "—";
  return n.toLocaleString("es-ES", { maximumFractionDigits: decimales });
}

/** «Pan de molde integral» → «pan-de-molde-integral» (para direcciones de hotel). */
export function aSlug(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}
