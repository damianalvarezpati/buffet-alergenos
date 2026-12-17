"use client";
// Nombre y descripción en los 10 idiomas, con traducción automática de lo que falte.
import { useState, useTransition } from "react";
import { Languages } from "lucide-react";
import { toast } from "sonner";
import { traducir } from "@/app/acciones/comunes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { IDIOMAS, NOMBRE_IDIOMA, type Textos } from "@/lib/constantes";

export function EditorIdiomas({ nombres, descripciones, onChange, nombrePlaceholder, sinDescripcion = false }: {
  nombres: Textos; descripciones: Textos;
  onChange: (n: Textos, d: Textos) => void;
  nombrePlaceholder?: Textos;
  /** Solo nombres (categorías, títulos). */
  sinDescripcion?: boolean;
}) {
  const [traduciendo, empezar] = useTransition();
  const [abierto, setAbierto] = useState(false);
  const faltan = IDIOMAS.filter((l) => !nombres[l]?.trim() && !nombrePlaceholder?.[l]).length;

  function traducirTodo() {
    empezar(async () => {
      // Si no hay nombre en español, se traduce desde el de referencia (el nombre base)
      const sinEs = !nombres.es?.trim();
      const lista: Textos[] = [sinEs ? { ...nombres, es: nombrePlaceholder?.es ?? "" } : nombres];
      if (Object.values(descripciones).some((v) => v?.trim())) lista.push(descripciones);
      const r = await traducir(lista);
      if (r.error) { toast.error(r.error); return; }
      const n = { ...r.textos![0] };
      if (sinEs) delete n.es;
      onChange(n, r.textos![1] ?? descripciones);
      toast.success("Traducciones completadas. Revísalas antes de guardar.");
      setAbierto(true);
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={() => setAbierto(!abierto)} className="text-sm font-medium underline-offset-4 hover:underline">
          {abierto ? "Ocultar idiomas" : `Ver los 10 idiomas${faltan ? ` (faltan ${faltan})` : ""}`}
        </button>
        <Button type="button" variant="outline" size="sm" onClick={traducirTodo} disabled={traduciendo || !(nombres.es || nombrePlaceholder?.es)}>
          <Languages className="size-4" /> {traduciendo ? "Traduciendo…" : "Traducir lo que falta"}
        </Button>
      </div>
      {abierto && (
        <div className="space-y-2.5 rounded-lg border bg-card p-3">
          {IDIOMAS.map((l) => (
            <div key={l} className={sinDescripcion ? "grid gap-1.5 sm:grid-cols-[90px_1fr] sm:items-start" : "grid gap-1.5 sm:grid-cols-[90px_1fr_1.4fr] sm:items-start"}>
              <span className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{NOMBRE_IDIOMA[l]}</span>
              <Input
                dir={l === "he" ? "rtl" : undefined} value={nombres[l] ?? ""} placeholder={nombrePlaceholder?.[l] ?? "Nombre"}
                onChange={(e) => onChange({ ...nombres, [l]: e.target.value }, descripciones)}
              />
              {!sinDescripcion && <Textarea
                dir={l === "he" ? "rtl" : undefined} rows={1} className="min-h-9" value={descripciones[l] ?? ""} placeholder="Descripción (opcional)"
                onChange={(e) => onChange(nombres, { ...descripciones, [l]: e.target.value })}
              />}
            </div>
          ))}
          <p className="text-xs text-muted-foreground">Si un idioma queda vacío, la carta muestra el inglés o, si tampoco hay, el español.</p>
        </div>
      )}
    </div>
  );
}
