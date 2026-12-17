"use client";
// Botones de menús: crear, duplicar, borrar y asignar a hoteles.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Copy, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { asignarMenuAHoteles, borrarMenu, crearMenu, duplicarMenu } from "@/app/acciones/menus";
import { Button } from "@/components/ui/button";

export function BotonNuevoMenu() {
  const router = useRouter();
  const [p, empezar] = useTransition();
  return (
    <Button disabled={p} onClick={() => {
      const nombre = prompt("Nombre del menú nuevo (p. ej. «Buffet desayuno 1»):");
      if (!nombre) return;
      empezar(async () => {
        const r = await crearMenu(nombre);
        if (!r.ok) toast.error(r.error); else router.push(`/admin/menus/${r.id}`);
      });
    }}><Plus className="size-4" /> Nuevo menú</Button>
  );
}

export function AccionesMenu({ id }: { id: number }) {
  const router = useRouter();
  const [p, empezar] = useTransition();
  return (
    <>
      <Button variant="outline" disabled={p} onClick={() => empezar(async () => {
        const r = await duplicarMenu(id);
        if (!r.ok) toast.error(r.error); else { toast.success("Menú duplicado"); router.push(`/admin/menus/${r.id}`); }
      })}><Copy className="size-4" /> Duplicar</Button>
      <Button variant="ghost" className="text-negativo" disabled={p} onClick={() => {
        if (!confirm("¿Borrar este menú? Los ingredientes y platos no se borran.")) return;
        empezar(async () => {
          const r = await borrarMenu(id);
          if (!r.ok) toast.error(r.error!); else router.replace("/admin/menus");
        });
      }}><Trash2 className="size-4" /> Borrar</Button>
    </>
  );
}

export function AsignarHoteles({ menuId, hoteles, asignados }: { menuId: number; hoteles: { id: number; nombre: string }[]; asignados: number[] }) {
  const router = useRouter();
  const [sel, setSel] = useState(new Set(asignados));
  const [p, empezar] = useTransition();
  const cambiado = sel.size !== asignados.length || asignados.some((a) => !sel.has(a));
  if (!hoteles.length) return <p className="text-sm text-muted-foreground">Todavía no hay hoteles.</p>;
  return (
    <div>
      <ul className="max-h-72 space-y-1 overflow-auto">
        {hoteles.map((h) => (
          <li key={h.id}><label className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-accent">
            <input type="checkbox" checked={sel.has(h.id)} onChange={(e) => { const s = new Set(sel); if (e.target.checked) s.add(h.id); else s.delete(h.id); setSel(s); }} /> {h.nombre}
          </label></li>
        ))}
      </ul>
      {cambiado && <Button size="sm" className="mt-3" disabled={p} onClick={() => empezar(async () => {
        const r = await asignarMenuAHoteles(menuId, [...sel]);
        if (!r.ok) toast.error(r.error!); else { toast.success("Hoteles actualizados"); router.refresh(); }
      })}>Guardar hoteles</Button>}
    </div>
  );
}
