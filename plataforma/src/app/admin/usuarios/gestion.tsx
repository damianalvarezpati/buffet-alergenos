"use client";
// Todas las personas con acceso: administradores y usuarios de cada hotel.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";
import { cambiarUsuario, crearUsuario, restablecerClave } from "@/app/acciones/hoteles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export interface FilaUsuario { id: number; nombre: string; email: string; rol: "admin" | "hotel"; hotel: string | null; puedeVerificar: boolean; activo: boolean; ultimoAcceso: string | null }
const sel = "h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm";

export function GestionUsuarios({ usuarios, hoteles, yo }: { usuarios: FilaUsuario[]; hoteles: { id: number; nombre: string }[]; yo: number }) {
  const router = useRouter();
  const [p, empezar] = useTransition();
  const [clave, setClave] = useState<{ email: string; clave: string } | null>(null);
  const [n, setN] = useState({ nombre: "", email: "", rol: "hotel" as "admin" | "hotel", hotelId: "", puedeVerificar: false });
  const hacer = (f: () => Promise<{ ok: boolean; error?: string }>) => empezar(async () => { const r = await f(); if (!r.ok) toast.error(r.error ?? "Error"); else router.refresh(); });

  return (
    <div className="space-y-5">
      {clave && (
        <div className="rounded-lg border border-positivo/30 bg-positivo-suave p-4 text-sm">
          <p className="font-medium">Contraseña de {clave.email}:</p>
          <p className="my-1 select-all font-mono text-lg tracking-wider">{clave.clave}</p>
          <p className="text-xs text-muted-foreground">Cópiala y dásela a la persona. No se volverá a mostrar. Entra en esta misma web, en /entrar.</p>
          <button className="mt-1 text-xs underline" onClick={() => setClave(null)}>Ya la he copiado</button>
        </div>
      )}
      <div className="overflow-x-auto rounded-xl bg-card shadow-tarjeta">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs text-muted-foreground"><tr><th className="p-3">Persona</th><th className="p-3">Acceso</th><th className="p-3">Verifica</th><th className="p-3">Último acceso</th><th className="p-3" /></tr></thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id} className={`border-b last:border-0 ${u.activo ? "" : "opacity-50"}`}>
                <td className="p-3"><b className="font-medium">{u.nombre}</b><span className="block text-xs text-muted-foreground">{u.email}</span></td>
                <td className="p-3">{u.rol === "admin" ? <span className="rounded bg-azul-noche px-1.5 py-0.5 text-xs text-white">Administración</span> : u.hotel}</td>
                <td className="p-3"><Switch checked={u.puedeVerificar} disabled={p} onCheckedChange={(v) => hacer(() => cambiarUsuario(u.id, { puedeVerificar: v }))} /></td>
                <td className="p-3 text-xs text-muted-foreground">{u.ultimoAcceso ?? "Nunca"}</td>
                <td className="whitespace-nowrap p-3 text-right">
                  <Button size="sm" variant="ghost" disabled={p} onClick={() => empezar(async () => { const r = await restablecerClave(u.id); if (!r.ok) toast.error(r.error); else setClave({ email: u.email, clave: r.clave }); })}><KeyRound className="size-4" /> Nueva clave</Button>
                  {u.id !== yo && <Button size="sm" variant="ghost" disabled={p} onClick={() => hacer(() => cambiarUsuario(u.id, { activo: !u.activo }))}>{u.activo ? "Desactivar" : "Activar"}</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-xl bg-card p-4 shadow-tarjeta sm:p-5">
        <p className="mb-3 text-sm font-semibold">Dar acceso a alguien</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_1fr_1fr_auto_auto] lg:items-end">
          <div className="space-y-1"><Label className="text-xs">Nombre</Label><Input value={n.nombre} onChange={(e) => setN({ ...n, nombre: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Correo</Label><Input type="email" value={n.email} onChange={(e) => setN({ ...n, email: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Tipo</Label>
            <select className={sel} value={n.rol} onChange={(e) => setN({ ...n, rol: e.target.value as "admin" | "hotel" })}><option value="hotel">Personal de un hotel</option><option value="admin">Administración (ve todo)</option></select></div>
          <div className="space-y-1"><Label className="text-xs">Hotel</Label>
            <select className={sel} value={n.hotelId} disabled={n.rol === "admin"} onChange={(e) => setN({ ...n, hotelId: e.target.value })}><option value="">Elegir…</option>{hoteles.map((h) => <option key={h.id} value={h.id}>{h.nombre}</option>)}</select></div>
          <label className="flex h-9 items-center gap-1.5 text-xs"><Switch checked={n.puedeVerificar} onCheckedChange={(v) => setN({ ...n, puedeVerificar: v })} /> Puede verificar</label>
          <Button disabled={p} onClick={() => empezar(async () => {
            const r = await crearUsuario({ nombre: n.nombre, email: n.email, rol: n.rol, hotelId: n.rol === "hotel" ? Number(n.hotelId) || null : null, puedeVerificar: n.puedeVerificar });
            if (!r.ok) { toast.error(r.error); return; }
            setClave({ email: n.email, clave: r.clave });
            setN({ nombre: "", email: "", rol: "hotel", hotelId: "", puedeVerificar: false });
            router.refresh();
          })}>Dar acceso</Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">«Puede verificar» permite marcar ingredientes como comprobados con la ficha del proveedor. Dalo solo a quien sea responsable de cocina o calidad.</p>
      </div>
    </div>
  );
}
