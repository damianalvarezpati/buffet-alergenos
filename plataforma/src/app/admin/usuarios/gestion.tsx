"use client";
// Todas las personas con acceso: administradores y gente de cada hotel. Solo lo ve el administrador.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, KeyRound, Minus } from "lucide-react";
import { toast } from "sonner";
import { cambiarUsuario, crearUsuario, restablecerClave } from "@/app/acciones/hoteles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { NOMBRE_PERFIL, PERFILES, TABLA_PERMISOS, type Perfil } from "@/lib/roles";

export interface FilaUsuario { id: number; nombre: string; email: string; rol: "admin" | "hotel"; hotel: string | null; perfil: Perfil; puedeInvitar: boolean; puedeVerificar: boolean; activo: boolean; ultimoAcceso: string | null }
const sel = "h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm";

export function GestionUsuarios({ usuarios, hoteles, yo }: { usuarios: FilaUsuario[]; hoteles: { id: number; nombre: string }[]; yo: number }) {
  const router = useRouter();
  const [p, empezar] = useTransition();
  const [clave, setClave] = useState<{ email: string; clave: string } | null>(null);
  const [n, setN] = useState({ nombre: "", email: "", rol: "hotel" as "admin" | "hotel", hotelId: "", perfil: "cocina" as Perfil, puedeInvitar: false });
  const hacer = (f: () => Promise<{ ok: boolean; error?: string }>) => empezar(async () => { const r = await f(); if (!r.ok) toast.error(r.error ?? "Error"); else router.refresh(); });

  return (
    <div className="space-y-5">
      {clave && (
        <div className="rounded-lg border border-positivo/30 bg-positivo-suave p-4 text-sm" role="status">
          <p className="font-medium">Contraseña de {clave.email}:</p>
          <p className="my-1 select-all font-mono text-lg tracking-wider">{clave.clave}</p>
          <p className="text-xs text-muted-foreground">Cópiala y dásela a la persona. No se volverá a mostrar. Entra en esta misma web, en /entrar.</p>
          <button className="mt-1 text-xs underline" onClick={() => setClave(null)}>Ya la he copiado</button>
        </div>
      )}
      <div className="overflow-x-auto rounded-xl bg-card shadow-tarjeta">
        <table className="w-full text-sm">
          <thead className="border-b text-left text-xs text-muted-foreground"><tr><th className="p-3">Persona</th><th className="p-3">Dónde</th><th className="p-3">Perfil</th><th className="p-3">Permisos extra</th><th className="p-3">Último acceso</th><th className="p-3" /></tr></thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id} className={`border-b last:border-0 ${u.activo ? "" : "opacity-50"}`}>
                <td className="p-3"><b className="font-medium">{u.nombre}</b><span className="block text-xs text-muted-foreground">{u.email}</span></td>
                <td className="p-3">{u.rol === "admin" ? <span className="rounded bg-azul-noche px-1.5 py-0.5 text-xs text-white">Central</span> : u.hotel}</td>
                <td className="p-3">{u.rol === "admin" ? "Administrador" : (
                  <select aria-label={`Perfil de ${u.nombre}`} className={sel} value={u.perfil} disabled={p} onChange={(e) => hacer(() => cambiarUsuario(u.id, { perfil: e.target.value as Perfil }))}>
                    {PERFILES.map((x) => <option key={x} value={x}>{NOMBRE_PERFIL[x]}</option>)}
                  </select>)}</td>
                <td className="p-3">{u.rol === "admin"
                  ? <label className="flex items-center gap-1.5 text-xs"><Switch checked={u.puedeVerificar} disabled={p} onCheckedChange={(v) => hacer(() => cambiarUsuario(u.id, { puedeVerificar: v }))} /> Verifica</label>
                  : <label className="flex items-center gap-1.5 text-xs"><Switch checked={u.puedeInvitar} disabled={p} onCheckedChange={(v) => hacer(() => cambiarUsuario(u.id, { puedeInvitar: v }))} /> Invita a otros</label>}</td>
                <td className="p-3 text-xs text-muted-foreground">{u.ultimoAcceso ?? "Nunca"}</td>
                <td className="whitespace-nowrap p-3 text-right">
                  <Button size="sm" variant="ghost" disabled={p} onClick={() => empezar(async () => { const r = await restablecerClave(u.id); if (!r.ok) toast.error(r.error); else setClave({ email: u.email, clave: r.clave }); })}><KeyRound className="size-4" /> Nueva clave</Button>
                  {u.id !== yo && <Button size="sm" variant="ghost" disabled={p} onClick={() => hacer(() => cambiarUsuario(u.id, { activo: !u.activo }))}>{u.activo ? "Quitar acceso" : "Dar acceso"}</Button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="rounded-xl bg-card p-4 shadow-tarjeta sm:p-5">
        <p className="mb-3 text-sm font-semibold">Dar acceso a alguien</p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1.2fr_1fr_1fr_1fr_auto] lg:items-end">
          <div className="space-y-1"><Label className="text-xs">Nombre</Label><Input value={n.nombre} onChange={(e) => setN({ ...n, nombre: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Correo</Label><Input type="email" value={n.email} onChange={(e) => setN({ ...n, email: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Tipo</Label>
            <select className={sel} value={n.rol} onChange={(e) => setN({ ...n, rol: e.target.value as "admin" | "hotel" })}><option value="hotel">De un hotel</option><option value="admin">Central (ve todo)</option></select></div>
          <div className="space-y-1"><Label className="text-xs">Hotel</Label>
            <select className={sel} value={n.hotelId} disabled={n.rol === "admin"} onChange={(e) => setN({ ...n, hotelId: e.target.value })}><option value="">Elegir…</option>{hoteles.map((h) => <option key={h.id} value={h.id}>{h.nombre}</option>)}</select></div>
          <div className="space-y-1"><Label className="text-xs">Perfil</Label>
            <select className={sel} value={n.perfil} disabled={n.rol === "admin"} onChange={(e) => setN({ ...n, perfil: e.target.value as Perfil })}>{PERFILES.map((x) => <option key={x} value={x}>{NOMBRE_PERFIL[x]}</option>)}</select></div>
          <Button disabled={p} onClick={() => empezar(async () => {
            const r = await crearUsuario({ nombre: n.nombre, email: n.email, rol: n.rol, hotelId: n.rol === "hotel" ? Number(n.hotelId) || null : null, perfil: n.perfil, puedeInvitar: n.puedeInvitar });
            if (!r.ok) { toast.error(r.error); return; }
            setClave({ email: n.email, clave: r.clave });
            setN({ nombre: "", email: "", rol: "hotel", hotelId: "", perfil: "cocina", puedeInvitar: false });
            router.refresh();
          })}>Dar acceso</Button>
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl bg-card p-4 shadow-tarjeta sm:p-5">
        <p className="mb-3 text-sm font-semibold">Qué puede hacer cada perfil</p>
        <table className="w-full min-w-[32rem] text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th className="pb-2" /><th className="pb-2 text-center">Central</th>{PERFILES.map((x) => <th key={x} className="pb-2 text-center">{NOMBRE_PERFIL[x]}</th>)}</tr></thead>
          <tbody>{TABLA_PERMISOS.map((f) => (
            <tr key={f.que} className="border-t">
              <td className="py-2">{f.que}</td>
              {[f.admin, f.responsable, f.cocina, f.consulta].map((v, i) => <td key={i} className="py-2 text-center">{v ? <Check className="mx-auto size-4 text-positivo" aria-label="Sí" /> : <Minus className="mx-auto size-4 text-muted-foreground/50" aria-label="No" />}</td>)}
            </tr>))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted-foreground">«Editar algo de la central» solo si lo marcas en la ficha de ese ingrediente o plato. «Dar acceso» solo si activas «Invita a otros» a esa persona, y hasta el máximo de su hotel.</p>
      </div>
    </div>
  );
}
