"use client";
// «Mi carta»: todo lo que ven los clientes del hotel, con la opción de ocultar y volver a mostrar.
import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Search, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import { ocultarLinea } from "@/app/acciones/hoteles";
import { CirculosAlergenos } from "./alergenos";
import { Segmentado } from "./formulario-producto";
import { Input } from "@/components/ui/input";
import type { MapaAlergenos } from "@/lib/constantes";
import { cn } from "@/lib/utils";

export interface LineaMiCarta {
  itemId: number; nombre: string; detalle: string; alergenos: MapaAlergenos; fotoUrl: string | null;
  propio: boolean; oculto: boolean; verificado: boolean; ruta: string;
}

export function MiCarta({ hotelId, lineas, puedeOcultar }: { hotelId: number; lineas: LineaMiCarta[]; puedeOcultar: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [vista, setVista] = useState<"todo" | "propios" | "ocultos">("todo");
  const [p, empezar] = useTransition();
  const ocultos = lineas.filter((l) => l.oculto).length;
  const propios = lineas.filter((l) => l.propio).length;
  const filtradas = useMemo(() => lineas.filter((l) =>
    (vista === "todo" || (vista === "propios" ? l.propio : l.oculto)) && (!q || l.nombre.toLowerCase().includes(q.toLowerCase()))), [lineas, q, vista]);

  function cambiar(l: LineaMiCarta) {
    empezar(async () => {
      const r = await ocultarLinea(hotelId, l.itemId, !l.oculto, l.nombre);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success(l.oculto ? `«${l.nombre}» vuelve a tu carta` : `«${l.nombre}» ya no sale en tu carta`, {
        action: { label: "Deshacer", onClick: () => empezar(async () => { await ocultarLinea(hotelId, l.itemId, l.oculto, l.nombre); router.refresh(); }) },
      });
      router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-[1fr_20rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en tu carta" className="h-10 pl-9 text-base" />
        </div>
        <Segmentado valor={vista} onChange={setVista} opciones={[
          { v: "todo", t: `Todo · ${lineas.length}` }, { v: "propios", t: `Propios · ${propios}` }, { v: "ocultos", t: `Ocultos · ${ocultos}` },
        ]} />
      </div>

      <ul className="divide-y overflow-hidden rounded-2xl bg-card shadow-tarjeta">
        {filtradas.length === 0 && (
          <li className="flex flex-col items-center gap-2 px-4 py-10 text-center">
            <span className="grid size-10 place-items-center rounded-xl bg-muted"><UtensilsCrossed className="size-5 text-muted-foreground" /></span>
            <span className="text-sm font-medium">{vista === "ocultos" ? "No tienes nada oculto" : vista === "propios" ? "Aún no tienes productos propios" : "No hay nada con ese nombre"}</span>
          </li>
        )}
        {filtradas.map((l) => (
          <li key={l.itemId} className={cn("flex items-center gap-3 px-3 py-2.5 sm:px-4", l.oculto && "bg-muted/40")}>
            <Link href={l.ruta} className="flex min-w-0 flex-1 items-center gap-3">
              <span className={cn("size-12 shrink-0 overflow-hidden rounded-xl bg-muted", l.oculto && "opacity-50")}>
                {l.fotoUrl && <img src={l.fotoUrl} alt="" className="size-full object-cover" loading="lazy" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn("block text-[15px] leading-snug font-medium", l.oculto && "text-muted-foreground line-through decoration-1")}>{l.nombre}</span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <span>{l.detalle}</span>
                  {l.propio && <span className="rounded-full bg-azul-noche/10 px-1.5 py-px text-[11px] font-medium text-azul-noche">Propio</span>}
                  {!l.verificado && <span className="rounded-full bg-aviso-suave px-1.5 py-px text-[11px] font-medium text-aviso">Sin verificar</span>}
                </span>
                <span className="mt-1 block"><CirculosAlergenos alergenos={l.alergenos} tam={16} vacio="" /></span>
              </span>
            </Link>
            {puedeOcultar && (
              <button type="button" disabled={p} onClick={() => cambiar(l)} aria-label={l.oculto ? `Mostrar ${l.nombre}` : `Ocultar ${l.nombre}`}
                className="flex size-11 shrink-0 flex-col items-center justify-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground">
                {l.oculto ? <Eye className="size-5" /> : <EyeOff className="size-5" />}
                <span className="text-[10px]">{l.oculto ? "Mostrar" : "Ocultar"}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
