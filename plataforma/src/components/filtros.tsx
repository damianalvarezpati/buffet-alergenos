"use client";
// Barra de filtros que se guarda en la dirección (así un filtro se puede compartir o volver atrás).
import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";

export interface CampoFiltro { nombre: string; etiqueta: string; opciones: { valor: string; texto: string }[] }

export function Filtros({ buscar, campos = [] }: { buscar?: string; campos?: CampoFiltro[] }) {
  const router = useRouter();
  const ruta = usePathname();
  const params = useSearchParams();
  const [q, setQ] = useState(params.get("q") ?? "");

  function poner(nombre: string, valor: string) {
    const p = new URLSearchParams(params.toString());
    if (valor) p.set(nombre, valor); else p.delete(nombre);
    p.delete("pagina");
    router.replace(`${ruta}?${p.toString()}`, { scroll: false });
  }

  useEffect(() => {
    if ((params.get("q") ?? "") === q) return;
    const t = setTimeout(() => poner("q", q), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const hayFiltros = campos.some((c) => params.get(c.nombre)) || params.get("q");

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {buscar && (
        <div className="relative min-w-60 flex-1">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={buscar} className="bg-card pl-9" />
        </div>
      )}
      {campos.map((c) => (
        <select
          key={c.nombre} value={params.get(c.nombre) ?? ""} onChange={(e) => poner(c.nombre, e.target.value)}
          className="h-9 rounded-md border border-input bg-card px-2.5 text-sm"
          aria-label={c.etiqueta}
        >
          <option value="">{c.etiqueta}: todos</option>
          {c.opciones.map((o) => <option key={o.valor} value={o.valor}>{c.etiqueta}: {o.texto}</option>)}
        </select>
      ))}
      {hayFiltros && (
        <button onClick={() => { setQ(""); router.replace(ruta); }} className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <X className="size-3.5" /> Quitar filtros
        </button>
      )}
    </div>
  );
}
