"use client";
// Piezas del panel central para un hotel: cartas adicionales y «pasar a la central».
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { borrarCarta, guardarCarta, pasarACentral } from "@/app/acciones/hoteles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export function BotonPasarCentral({ tipo, id, nombre }: { tipo: "articulo" | "plato"; id: number; nombre: string }) {
  const router = useRouter();
  const [p, empezar] = useTransition();
  return (
    <Button size="sm" variant="outline" disabled={p} onClick={() => {
      if (!confirm(`«${nombre}» pasará al catálogo central. El hotel lo seguirá teniendo y podrá editarlo; tú podrás ponerlo en menús de otros hoteles. ¿Seguir?`)) return;
      empezar(async () => { const r = await pasarACentral(tipo, id); if (!r.ok) toast.error(r.error); else { toast.success("Ya está en la central"); router.refresh(); } });
    }}><ArrowUpRight className="size-4" /> Pasar a la central</Button>
  );
}

export interface CartaFila { id: number; nombre: string; slug: string; menuIds: number[]; activo: boolean }

export function GestorCartas({ hotelId, slugPrincipal, cartas, menus }: { hotelId: number; slugPrincipal: string; cartas: CartaFila[]; menus: { id: number; nombre: string }[] }) {
  const router = useRouter();
  const [editando, setEditando] = useState<CartaFila | null>(null);
  const [p, empezar] = useTransition();
  const nombreMenu = (id: number) => menus.find((m) => m.id === id)?.nombre ?? "—";
  return (
    <div className="space-y-3">
      <ul className="divide-y text-sm">
        <li className="flex items-center gap-3 py-2">
          <img src={`/api/qr/${slugPrincipal}`} alt="" className="size-12 rounded-md border bg-white" />
          <span className="min-w-0 flex-1"><b className="font-medium">Carta principal</b><span className="block truncate text-xs text-muted-foreground">/h/{slugPrincipal} · todos los menús</span></span>
          <a className="text-xs underline" href={`/h/${slugPrincipal}`} target="_blank" rel="noreferrer">Abrir</a>
        </li>
        {cartas.map((c) => (
          <li key={c.id} className={`flex items-center gap-3 py-2 ${c.activo ? "" : "opacity-50"}`}>
            <img src={`/api/qr/${c.slug}`} alt="" className="size-12 rounded-md border bg-white" />
            <span className="min-w-0 flex-1"><b className="font-medium">{c.nombre}</b><span className="block text-xs text-muted-foreground">/h/{c.slug} · {c.menuIds.map(nombreMenu).join(", ")}</span></span>
            <a className="text-xs underline" href={`/h/${c.slug}`} target="_blank" rel="noreferrer">Abrir</a>
            <Button size="sm" variant="ghost" onClick={() => setEditando(c)}>Editar</Button>
          </li>
        ))}
      </ul>
      {!editando && <Button size="sm" variant="outline" onClick={() => setEditando({ id: 0, nombre: "", slug: "", menuIds: [], activo: true })}><Plus className="size-4" /> Otra carta con su QR</Button>}
      {editando && (
        <div className="space-y-3 rounded-xl bg-muted/60 p-3">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1"><Label className="text-xs">Nombre</Label><Input className="h-10" value={editando.nombre} placeholder="Carta de verano" onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} /></div>
            <div className="space-y-1"><Label className="text-xs">Dirección</Label><div className="flex items-center gap-1 text-sm"><span className="text-muted-foreground">/h/</span><Input className="h-10" value={editando.slug} placeholder={`${slugPrincipal}-verano`} onChange={(e) => setEditando({ ...editando, slug: e.target.value })} /></div></div>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Menús que salen en esta carta</Label>
            <div className="flex flex-wrap gap-2">
              {menus.map((m) => {
                const on = editando.menuIds.includes(m.id);
                return <button key={m.id} type="button" aria-pressed={on} onClick={() => setEditando({ ...editando, menuIds: on ? editando.menuIds.filter((x) => x !== m.id) : [...editando.menuIds, m.id] })}
                  className={`min-h-9 rounded-full border px-3 text-sm ${on ? "border-azul-noche bg-azul-noche text-white" : "bg-card"}`}>{m.nombre}</button>;
              })}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm"><Switch checked={editando.activo} onCheckedChange={(v) => setEditando({ ...editando, activo: v })} /> Activa</label>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" disabled={p} onClick={() => empezar(async () => {
              const r = await guardarCarta(hotelId, { ...editando, id: editando.id || null });
              if (!r.ok) toast.error(r.error); else { toast.success("Carta guardada"); setEditando(null); router.refresh(); }
            })}>Guardar</Button>
            <Button size="sm" variant="outline" onClick={() => setEditando(null)}>Cancelar</Button>
            {editando.id > 0 && <Button size="sm" variant="outline" className="border-negativo/40 text-negativo" disabled={p} onClick={() => {
              if (!confirm("Su QR dejará de funcionar. ¿Borrar esta carta?")) return;
              empezar(async () => { const r = await borrarCarta(editando.id); if (!r.ok) toast.error(r.error); else { setEditando(null); router.refresh(); } });
            }}><Trash2 className="size-4" /> Borrar</Button>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Qué hoteles pueden editar este ingrediente o plato de la central (por defecto, ninguno). */
export function PermisosEdicion({ tipo, id, hoteles, marcados }: { tipo: "articulo" | "plato"; id: number; hoteles: { id: number; nombre: string }[]; marcados: number[] }) {
  const router = useRouter();
  const [sel, setSel] = useState(marcados);
  const [p, empezar] = useTransition();
  const cambiado = JSON.stringify([...sel].sort()) !== JSON.stringify([...marcados].sort());
  return (
    <div className="space-y-2">
      {hoteles.map((h) => (
        <label key={h.id} className="flex min-h-9 items-center justify-between gap-3 text-sm">{h.nombre}
          <Switch checked={sel.includes(h.id)} onCheckedChange={(v) => setSel(v ? [...sel, h.id] : sel.filter((x) => x !== h.id))} /></label>
      ))}
      {cambiado && <Button size="sm" disabled={p} onClick={() => empezar(async () => {
        const { guardarPermisosEdicion } = await import("@/app/acciones/hoteles");
        const r = await guardarPermisosEdicion(tipo, id, sel);
        if (!r.ok) toast.error(r.error); else { toast.success("Permisos guardados"); router.refresh(); }
      })}>Guardar permisos</Button>}
    </div>
  );
}
