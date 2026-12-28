"use client";
// Buscador del catálogo: escribe y elige un artículo o plato.
import { useEffect, useRef, useState, useTransition } from "react";
import { Search } from "lucide-react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { buscarCatalogo, type ResultadoBusqueda } from "@/app/acciones/comunes";
import { Input } from "@/components/ui/input";
import { CirculosAlergenos } from "./alergenos";

export function BuscadorCatalogo({ tipos = ["articulo", "plato"], hotelId, onElegir, placeholder, excluir }: {
  tipos?: ("articulo" | "plato")[]; hotelId?: number | null; onElegir: (r: ResultadoBusqueda) => void;
  placeholder?: string; excluir?: Set<string>;
}) {
  const ruta = usePathname();
  // En el panel del hotel se ofrece crear lo que no encuentra
  const enHotel = ruta.startsWith("/hotel");
  const [q, setQ] = useState("");
  const [res, setRes] = useState<ResultadoBusqueda[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [buscando, empezar] = useTransition();
  const caja = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLInputElement>(null);

  // Se cierra al pulsar fuera de la caja
  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener("mousedown", fuera);
    return () => document.removeEventListener("mousedown", fuera);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const t = setTimeout(() => empezar(async () => setRes(await buscarCatalogo(q, tipos, hotelId))), 220);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, abierto]);

  return (
    <div className="relative" ref={caja}>
      <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
      <Input
        ref={entrada} value={q} onChange={(e) => { setQ(e.target.value); setAbierto(true); }} onFocus={() => setAbierto(true)}
        onKeyDown={(e) => { if (e.key === "Escape") { setAbierto(false); entrada.current?.blur(); } }}
        placeholder={placeholder ?? "Buscar por nombre, marca, EAN o código…"} className="pl-9"
      />
      {abierto && (
        <div className="absolute z-30 mt-1 max-h-80 w-full overflow-auto rounded-lg border bg-popover p-1 shadow-lg">
          {buscando && !res.length && <p className="p-3 text-sm text-muted-foreground">Buscando…</p>}
          {!buscando && !res.length && <p className="p-3 text-sm text-muted-foreground">
            No está en tu catálogo.{enHotel ? <> Créalo antes en <Link href="/hotel/articulos/nuevo" className="font-medium text-foreground underline underline-offset-2">Nuevo producto</Link>.</> : null}
          </p>}
          {res.map((r) => {
            const ya = excluir?.has(`${r.tipo}-${r.id}`);
            return (
              <button
                type="button" key={`${r.tipo}-${r.id}`} disabled={ya}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { onElegir(r); setQ(""); setAbierto(false); entrada.current?.blur(); }}
                className="flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent disabled:opacity-40"
              >
                <span className="size-9 shrink-0 overflow-hidden rounded-md bg-muted">
                  {r.fotoUrl && <img src={r.fotoUrl} alt="" className="size-full object-cover" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.nombre}{r.tipo === "plato" && <span className="ml-1.5 rounded bg-azul-noche/10 px-1 text-[10px] font-semibold uppercase text-azul-noche">Plato</span>}{r.propio && <span className="ml-1.5 rounded bg-aviso-suave px-1 text-[10px] font-semibold uppercase text-aviso">Propio</span>}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.detalle || "—"}</span>
                </span>
                {r.tipo === "articulo" && <CirculosAlergenos alergenos={r.alergenos} tam={16} vacio="" />}
                {ya && <span className="text-xs text-muted-foreground">Ya está</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
