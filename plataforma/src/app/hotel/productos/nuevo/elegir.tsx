"use client";
import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, ChefHat, ChevronRight, Package } from "lucide-react";
import { toast } from "sonner";
import { crearMenu } from "@/app/acciones/menus";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const OPCIONES = [
  { href: "/hotel/articulos/nuevo", icono: Package, titulo: "Producto", sub: "Algo que compras o sirves tal cual: un yogur, una tarta, un zumo." },
  { href: "/hotel/platos/nuevo", icono: ChefHat, titulo: "Plato", sub: "Una receta con varios ingredientes. Los alérgenos se calculan solos." },
];

export function ElegirNuevo() {
  const router = useRouter();
  const [menu, setMenu] = useState<string | null>(null);
  const [p, empezar] = useTransition();
  return (
    <div className="max-w-xl space-y-3">
      <ul className="divide-y overflow-hidden rounded-2xl bg-card shadow-tarjeta">
        {OPCIONES.map(({ href, icono: I, titulo, sub }) => (
          <li key={href}>
            <Link href={href} className="flex min-h-20 items-center gap-4 px-4 py-3 hover:bg-accent/60">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-azul-noche/[0.08]"><I className="size-6 text-azul-noche" /></span>
              <span className="min-w-0 flex-1"><span className="block text-base font-semibold">{titulo}</span><span className="block text-sm text-muted-foreground">{sub}</span></span>
              <ChevronRight className="size-5 text-muted-foreground" />
            </Link>
          </li>
        ))}
        <li>
          <button type="button" onClick={() => setMenu(menu === null ? "" : null)} className="flex min-h-20 w-full items-center gap-4 px-4 py-3 text-left hover:bg-accent/60">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-azul-noche/[0.08]"><BookOpen className="size-6 text-azul-noche" /></span>
            <span className="min-w-0 flex-1"><span className="block text-base font-semibold">Menú</span><span className="block text-sm text-muted-foreground">Agrupa productos, por ejemplo para una carta de temporada.</span></span>
            <ChevronRight className="size-5 text-muted-foreground" />
          </button>
          {menu !== null && (
            <form className="flex gap-2 border-t px-4 py-3" onSubmit={(e) => { e.preventDefault(); empezar(async () => {
              const r = await crearMenu(menu);
              if (!r.ok) { toast.error(r.error); return; }
              router.push(`/hotel/menus/${r.id}`);
            }); }}>
              <Input autoFocus className="h-11 text-base" value={menu} onChange={(e) => setMenu(e.target.value)} placeholder="Nombre del menú" />
              <Button className="h-11" disabled={p}>Crear</Button>
            </form>
          )}
        </li>
      </ul>
    </div>
  );
}
