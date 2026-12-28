"use client";
// Círculos de alérgenos: los mismos colores e iconos que ve el cliente en la carta.
import { ALERGENOS, NOMBRE_ALERGENO, type Alergeno, type MapaAlergenos } from "@/lib/constantes";
import { ICONOS } from "@/lib/iconos";
import { cn } from "@/lib/utils";

export function IconoAlergeno({ a, nivel, tam = 22 }: { a: Alergeno; nivel: "X" | "T" | ""; tam?: number }) {
  const [color, trazo] = ICONOS[a];
  const activo = nivel === "X";
  const trazas = nivel === "T";
  return (
    <span
      title={`${NOMBRE_ALERGENO[a]}${activo ? ": contiene" : trazas ? ": puede contener trazas" : ""}`}
      className="inline-grid shrink-0 place-items-center rounded-full"
      style={{
        width: tam, height: tam,
        background: activo ? color : "transparent",
        boxShadow: trazas ? `inset 0 0 0 1.5px ${color}` : !nivel ? "inset 0 0 0 1px #D9D4CA" : undefined,
      }}
    >
      <svg width={tam * 0.66} height={tam * 0.66} viewBox="0 0 24 24" fill="none" stroke={activo ? "#fff" : nivel ? color : "#B5B0A6"} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={trazo} />
      </svg>
    </span>
  );
}

/** Solo los alérgenos presentes (contiene relleno; trazas con contorno). */
export function CirculosAlergenos({ alergenos, tam = 20, vacio = "—" }: { alergenos: MapaAlergenos; tam?: number; vacio?: string }) {
  const presentes = ALERGENOS.filter((a) => alergenos[a]);
  if (!presentes.length) return <span className="text-xs text-muted-foreground">{vacio}</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {presentes.map((a) => <IconoAlergeno key={a} a={a} nivel={alergenos[a]!} tam={tam} />)}
    </span>
  );
}

/** Selector de los 14 alérgenos: cada toque pasa de «no» → «contiene» → «trazas» → «no». */
export function SelectorAlergenos({ valor, onChange, soloLectura, sinAyuda }: { valor: MapaAlergenos; onChange?: (v: MapaAlergenos) => void; soloLectura?: boolean; sinAyuda?: boolean }) {
  function tocar(a: Alergeno) {
    if (soloLectura || !onChange) return;
    const sig = !valor[a] ? "X" : valor[a] === "X" ? "T" : undefined;
    const nuevo = { ...valor };
    if (sig) nuevo[a] = sig; else delete nuevo[a];
    onChange(nuevo);
  }
  return (
    <div>
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-4">
        {ALERGENOS.map((a) => {
          const n = valor[a] ?? "";
          return (
            <button
              type="button" key={a} onClick={() => tocar(a)} disabled={soloLectura}
              aria-pressed={!!n}
              className={cn(
                "flex min-h-11 items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-sm transition-colors",
                n === "X" && "border-transparent bg-oscuro/[0.06] font-medium",
                n === "T" && "border-dashed",
                !soloLectura && "hover:bg-accent",
              )}
            >
              <IconoAlergeno a={a} nivel={n} tam={26} />
              {/* Nombre arriba y estado debajo: así el nombre cabe entero en el móvil */}
              <span className="flex min-w-0 flex-1 flex-col leading-tight">
                <span className="break-words">{NOMBRE_ALERGENO[a]}</span>
                <span className={cn("mt-0.5 text-[11px] font-semibold uppercase tracking-wide", n === "X" ? "text-negativo" : n === "T" ? "text-aviso" : "text-muted-foreground/60")}>
                  {n === "X" ? "Contiene" : n === "T" ? "Trazas" : "No"}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {!soloLectura && !sinAyuda && <p className="mt-2 text-xs text-muted-foreground">Toca un alérgeno para cambiarlo: No → Contiene → Trazas → No.</p>}
    </div>
  );
}
