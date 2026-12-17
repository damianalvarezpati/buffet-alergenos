"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { crearHotel } from "@/app/acciones/hoteles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { aSlug } from "@/lib/formato";

export function FormularioNuevoHotel({ menus }: { menus: { id: number; nombre: string; productos: number }[] }) {
  const router = useRouter();
  const [nombre, setNombre] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTocado, setSlugTocado] = useState(false);
  const [ciudad, setCiudad] = useState("");
  const [sel, setSel] = useState<number[]>([]);
  const [p, empezar] = useTransition();
  const slugFinal = slugTocado ? slug : aSlug(nombre.replace(/^catalonia\s+/i, ""));
  return (
    <div className="max-w-2xl space-y-5 rounded-xl bg-card p-5 shadow-tarjeta">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label>Nombre del hotel</Label><Input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Catalonia Atocha" autoFocus /></div>
        <div className="space-y-1.5"><Label>Ciudad</Label><Input value={ciudad} onChange={(e) => setCiudad(e.target.value)} placeholder="Madrid" /></div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Dirección de su carta</Label>
          <div className="flex items-center gap-1 text-sm"><span className="text-muted-foreground">/h/</span><Input value={slugFinal} onChange={(e) => { setSlug(e.target.value); setSlugTocado(true); }} /></div>
          <p className="text-xs text-muted-foreground">Es la que lleva el QR. Mejor no cambiarla una vez impreso.</p>
        </div>
      </div>
      <div>
        <Label>Menús que tendrá desde el principio</Label>
        {menus.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">Todavía no hay menús; podrás asignarlos después.</p> : (
          <ul className="mt-2 space-y-1">{menus.map((m) => (
            <li key={m.id}><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sel.includes(m.id)} onChange={(e) => setSel(e.target.checked ? [...sel, m.id] : sel.filter((x) => x !== m.id))} /> {m.nombre} <span className="text-muted-foreground">({m.productos} productos)</span></label></li>
          ))}</ul>
        )}
      </div>
      <Button disabled={p || !nombre.trim()} onClick={() => empezar(async () => {
        const r = await crearHotel({ nombre, slug: slugFinal, ciudad, menuIds: sel });
        if (!r.ok) { toast.error(r.error); return; }
        toast.success("Hotel creado. Ya tiene su QR.");
        router.push(`/admin/hoteles/${r.id}`);
      })}>{p ? "Creando…" : "Crear hotel y su QR"}</Button>
    </div>
  );
}
