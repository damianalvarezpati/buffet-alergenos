"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

export function Paginacion({ pagina, total, porPagina }: { pagina: number; total: number; porPagina: number }) {
  const ruta = usePathname();
  const params = useSearchParams();
  const paginas = Math.ceil(total / porPagina);
  if (paginas <= 1) return null;
  const enlace = (n: number) => { const p = new URLSearchParams(params.toString()); p.set("pagina", String(n)); return `${ruta}?${p}`; };
  return (
    <div className="mt-4 flex items-center justify-between text-sm text-muted-foreground">
      <span>Página {pagina} de {paginas} · {total.toLocaleString("es-ES")} en total</span>
      <div className="flex gap-2">
        {pagina > 1 && <Link className="rounded-md border bg-card px-3 py-1.5 hover:bg-accent" href={enlace(pagina - 1)}>Anterior</Link>}
        {pagina < paginas && <Link className="rounded-md border bg-card px-3 py-1.5 hover:bg-accent" href={enlace(pagina + 1)}>Siguiente</Link>}
      </div>
    </div>
  );
}
