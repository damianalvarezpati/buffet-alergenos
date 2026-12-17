"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { borrarCategoria, guardarCategoria } from "@/app/acciones/categorias";
import { EditorIdiomas } from "@/components/editor-textos";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Textos } from "@/lib/constantes";

export interface Cat { id: number | null; clave: string; nombres: Textos; icono: string; orden: number; usos: number }

export function FilaCategoria({ inicial }: { inicial: Cat }) {
  const router = useRouter();
  const [c, setC] = useState(inicial);
  const [abierta, setAbierta] = useState(inicial.id === null);
  const [p, empezar] = useTransition();
  const cambiado = JSON.stringify(c) !== JSON.stringify(inicial);
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input className="w-14 text-center text-lg" value={c.icono} onChange={(e) => setC({ ...c, icono: e.target.value })} aria-label="Icono" />
        <Input className="min-w-40 flex-1" value={c.nombres.es ?? ""} placeholder="Nombre en español" onChange={(e) => setC({ ...c, nombres: { ...c.nombres, es: e.target.value } })} />
        <Input className="w-20" inputMode="numeric" value={c.orden} onChange={(e) => setC({ ...c, orden: Number(e.target.value) || 0 })} aria-label="Orden" title="Orden en la carta" />
        <span className="w-24 text-xs text-muted-foreground">{c.id === null ? "nueva" : `${c.usos} productos`}</span>
        <Button size="sm" variant="ghost" onClick={() => setAbierta(!abierta)}>{abierta ? "Cerrar" : "Idiomas"}</Button>
        {(cambiado || c.id === null) && <Button size="sm" disabled={p} onClick={() => empezar(async () => {
          const r = await guardarCategoria(c.id, c);
          if (!r.ok) toast.error(r.error!); else { toast.success("Categoría guardada"); router.refresh(); }
        })}>Guardar</Button>}
        {c.id !== null && c.usos === 0 && <Button size="icon" variant="ghost" aria-label="Borrar" disabled={p} onClick={() => empezar(async () => {
          if (!confirm(`¿Borrar «${c.nombres.es}»?`)) return;
          const r = await borrarCategoria(c.id!);
          if (!r.ok) toast.error(r.error!); else router.refresh();
        })}><Trash2 className="size-4" /></Button>}
      </div>
      {abierta && <div className="mt-3"><EditorIdiomas sinDescripcion nombres={c.nombres} descripciones={{}} onChange={(n) => setC({ ...c, nombres: n })} /></div>}
    </li>
  );
}
