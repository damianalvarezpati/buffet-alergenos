"use client";
// Foto de un artículo, plato u hotel: se puede hacer con el móvil directamente.
import { useRef, useTransition } from "react";
import { Camera, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { subirFoto } from "@/app/acciones/comunes";
import { reducirImagen } from "@/lib/reducir-imagen";
import { Button } from "@/components/ui/button";

export function SubirFoto({ url, onChange, carpeta = "fotos", cuadrada = true, etiqueta = "Foto" }: {
  url: string | null; onChange: (url: string | null) => void; carpeta?: string; cuadrada?: boolean; etiqueta?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [subiendo, empezar] = useTransition();

  function elegir(f: File | undefined) {
    if (!f) return;
    empezar(async () => {
      const datos = new FormData();
      datos.set("archivo", await reducirImagen(f));
      datos.set("carpeta", carpeta);
      datos.set("cuadrada", cuadrada ? "si" : "no");
      const r = await subirFoto(datos);
      if (r.error) toast.error(r.error);
      else { onChange(r.url!); toast.success("Foto subida"); }
    });
  }

  return (
    <div className="flex items-center gap-3">
      <div className={cuadrada ? "size-24 overflow-hidden rounded-lg border bg-muted" : "h-16 w-48 overflow-hidden rounded-lg border bg-white p-2"}>
        { }
        {url ? <img src={url} alt="" className={cuadrada ? "size-full object-cover" : "size-full object-contain"} /> : <div className="grid size-full place-items-center text-xs text-muted-foreground">Sin {etiqueta.toLowerCase()}</div>}
      </div>
      <div className="flex flex-col gap-1.5">
        <input ref={ref} type="file" accept="image/*" className="hidden" onChange={(e) => { elegir(e.target.files?.[0]); e.target.value = ""; }} />
        <Button type="button" variant="outline" size="sm" onClick={() => ref.current?.click()} disabled={subiendo}>
          <Camera className="size-4" /> {subiendo ? "Subiendo…" : url ? `Cambiar ${etiqueta.toLowerCase()}` : `Subir ${etiqueta.toLowerCase()}`}
        </Button>
        {url && <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}><Trash2 className="size-4" /> Quitar</Button>}
      </div>
    </div>
  );
}
