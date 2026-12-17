"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, ChefHat, FileUp, Hotel, LayoutDashboard, ListTree, LogOut, Package, Tags, Users, History } from "lucide-react";
import { salir } from "@/app/acciones/sesion";
import { cn } from "@/lib/utils";

const ENLACES_ADMIN = [
  { href: "/admin", texto: "Resumen", icono: LayoutDashboard, exacto: true },
  { href: "/admin/articulos", texto: "Ingredientes", icono: Package },
  { href: "/admin/platos", texto: "Platos", icono: ChefHat },
  { href: "/admin/menus", texto: "Menús", icono: BookOpen },
  { href: "/admin/hoteles", texto: "Hoteles", icono: Hotel },
  { href: "/admin/importar", texto: "Importar", icono: FileUp },
  { href: "/admin/categorias", texto: "Categorías", icono: Tags },
  { href: "/admin/usuarios", texto: "Usuarios", icono: Users },
  { href: "/admin/historial", texto: "Historial", icono: History },
];

// Panel de un hotel: su carta, sus extras y sus productos propios
const ENLACES_HOTEL = [
  { href: "/hotel", texto: "Mi carta", icono: LayoutDashboard, exacto: true },
  { href: "/hotel/extras", texto: "Extras propios", icono: ListTree },
];

export function NavegacionAdmin({ nombre, hotel }: { nombre: string; hotel?: string }) {
  const ruta = usePathname();
  const ENLACES = hotel ? ENLACES_HOTEL : ENLACES_ADMIN;
  const inicio = hotel ? "/hotel" : "/admin";
  const activo = (h: string, exacto?: boolean) => (exacto ? ruta === h : ruta.startsWith(h));
  return (
    <>
      {/* Escritorio: barra lateral */}
      <aside className="sticky top-0 hidden h-dvh w-56 shrink-0 flex-col border-r bg-card px-3 py-5 lg:flex">
        <Link href={inicio} className="mb-6 px-2">
          <span className="block text-[13px] font-light tracking-[0.32em]">CATALONIA</span>
          <span className="block text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">Alérgenos</span>
        </Link>
        <nav className="flex flex-1 flex-col gap-0.5">
          {ENLACES.map(({ href, texto, icono: I, exacto }) => (
            <Link key={href} href={href} className={cn("flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-accent", activo(href, exacto) && "bg-azul-noche text-white hover:bg-azul-noche")}>
              <I className="size-4" /> {texto}
            </Link>
          ))}
        </nav>
        <div className="border-t px-2 pt-3 text-xs text-muted-foreground">
          <p className="mb-2 truncate">{nombre} · {hotel ?? "Administración"}</p>
          <form action={salir}><button className="flex items-center gap-1.5 hover:text-foreground"><LogOut className="size-3.5" /> Salir</button></form>
        </div>
      </aside>
      {/* Móvil: barra superior con menú desplazable */}
      <header className="sticky top-0 z-20 border-b bg-card lg:hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <span className="text-[12px] font-light tracking-[0.3em]">CATALONIA <span className="font-semibold tracking-[0.12em] text-muted-foreground">· ALÉRGENOS</span></span>
          <form action={salir}><button className="text-xs text-muted-foreground" aria-label="Salir"><LogOut className="size-4" /></button></form>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {ENLACES.map(({ href, texto, exacto }) => (
            <Link key={href} href={href} className={cn("shrink-0 rounded-full px-3 py-1 text-[13px]", activo(href, exacto) ? "bg-azul-noche text-white" : "bg-muted")}>{texto}</Link>
          ))}
        </nav>
      </header>
    </>
  );
}
