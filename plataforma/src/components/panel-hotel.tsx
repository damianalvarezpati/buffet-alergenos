"use client";
// Piezas de la ficha de un hotel. Las usan el administrador (/admin/hoteles/[id]) y el propio hotel (/hotel).
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, ArrowUp, KeyRound, X } from "lucide-react";
import { toast } from "sonner";
import { asignarMenus, cambiarUsuario, crearUsuario, guardarHotel, guardarTope, restablecerClave, type DatosHotel } from "@/app/acciones/hoteles";
import { DESCRIPCION_PERFIL, NOMBRE_PERFIL, PERFILES, type Perfil } from "@/lib/roles";
import { SubirFoto } from "./subir-foto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { EditorIdiomas } from "./editor-textos";

export function DatosHotelFormulario({ id, inicial, esAdmin }: { id: number; inicial: DatosHotel; esAdmin: boolean }) {
  const router = useRouter();
  const [d, setD] = useState(inicial);
  const [p, empezar] = useTransition();
  const cambiaSlug = d.slug !== inicial.slug;
  return (
    <div className="space-y-4">
      {esAdmin && <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label>Nombre</Label><Input value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} /></div>
        <div className="space-y-1.5"><Label>Ciudad</Label><Input value={d.ciudad ?? ""} onChange={(e) => setD({ ...d, ciudad: e.target.value || null })} /></div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Dirección de la carta</Label>
          <div className="flex items-center gap-1 text-sm"><span className="text-muted-foreground">/h/</span><Input value={d.slug} disabled={!esAdmin} onChange={(e) => setD({ ...d, slug: e.target.value })} /></div>
          {cambiaSlug && <p className="text-xs text-negativo">Si cambias la dirección, los QR ya impresos dejarán de funcionar.</p>}
        </div>
      </div>}
      <div className="space-y-1.5"><Label>Logo (horizontal, con fondo transparente)</Label><SubirFoto url={d.logoUrl ?? null} onChange={(u) => setD({ ...d, logoUrl: u })} carpeta="logos" cuadrada={false} etiqueta="Logo" /></div>
      <div className="space-y-1.5">
        <Label>Título y subtítulo de la portada <span className="font-normal text-muted-foreground">(vacíos: se usan los de siempre)</span></Label>
        <EditorIdiomas nombres={d.textos.titulo ?? {}} descripciones={d.textos.subtitulo ?? {}}
          onChange={(t, s) => setD({ ...d, textos: { titulo: t as Record<string, string>, subtitulo: s as Record<string, string> } })} />
      </div>
      {esAdmin && <label className="flex items-center gap-3 text-sm"><Switch checked={d.activo} onCheckedChange={(v) => setD({ ...d, activo: v })} /> Carta activa (si no, el QR muestra un error)</label>}
      <Button disabled={p} onClick={() => empezar(async () => {
        if (cambiaSlug && !confirm("Vas a cambiar la dirección: los QR impresos dejarán de funcionar. ¿Seguir?")) return;
        const r = await guardarHotel(id, d);
        if (!r.ok) toast.error(r.error); else { toast.success("Datos guardados"); router.refresh(); }
      })}>{p ? "Guardando…" : esAdmin ? "Guardar datos" : "Guardar portada"}</Button>
    </div>
  );
}

export function MenusDelHotel({ hotelId, todos, asignados }: { hotelId: number; todos: { id: number; nombre: string; productos: number }[]; asignados: number[] }) {
  const router = useRouter();
  const [lista, setLista] = useState(asignados);
  const [p, empezar] = useTransition();
  const cambiado = JSON.stringify(lista) !== JSON.stringify(asignados);
  const libres = todos.filter((m) => !lista.includes(m.id));
  const nombre = (id: number) => todos.find((m) => m.id === id);
  return (
    <div>
      {lista.length === 0 && <p className="mb-3 text-sm text-muted-foreground">Este hotel no tiene menús asignados.</p>}
      <ul className="mb-3 space-y-1">
        {lista.map((id, i) => (
          <li key={id} className="flex items-center gap-2 rounded-md bg-muted px-2.5 py-1.5 text-sm">
            <Link href={`/admin/menus/${id}`} className="flex-1 hover:underline">{nombre(id)?.nombre}</Link>
            <span className="text-xs text-muted-foreground">{nombre(id)?.productos} productos</span>
            <button aria-label="Subir" onClick={() => { const c = [...lista]; if (i > 0) { [c[i - 1], c[i]] = [c[i], c[i - 1]]; setLista(c); } }}><ArrowUp className="size-3.5" /></button>
            <button aria-label="Bajar" onClick={() => { const c = [...lista]; if (i < c.length - 1) { [c[i + 1], c[i]] = [c[i], c[i + 1]]; setLista(c); } }}><ArrowDown className="size-3.5" /></button>
            <button aria-label="Quitar" onClick={() => setLista(lista.filter((x) => x !== id))}><X className="size-3.5" /></button>
          </li>
        ))}
      </ul>
      {libres.length > 0 && (
        <select value="" onChange={(e) => e.target.value && setLista([...lista, Number(e.target.value)])} className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm">
          <option value="">Añadir un menú…</option>
          {libres.map((m) => <option key={m.id} value={m.id}>{m.nombre} ({m.productos})</option>)}
        </select>
      )}
      {cambiado && <Button className="mt-3" size="sm" disabled={p} onClick={() => empezar(async () => {
        const r = await asignarMenus(hotelId, lista);
        if (!r.ok) toast.error(r.error); else { toast.success("Menús del hotel guardados"); router.refresh(); }
      })}>Guardar menús</Button>}
    </div>
  );
}

export interface UsuarioFila { id: number; nombre: string; email: string; perfil: Perfil; puedeInvitar: boolean; activo: boolean; ultimoAcceso: string | null }

const selPerfil = "h-10 rounded-lg border border-input bg-card px-2 text-sm";

/**
 * Personas con acceso a un hotel. El administrador lo controla todo (perfil, invitar, tope).
 * Una persona del hotel con permiso de invitar puede dar acceso hasta el tope, sin repartir «invitar».
 */
export function UsuariosDelHotel({ hotelId, usuarios, esAdmin, yo, tope, daPerfiles = PERFILES }: { hotelId: number; usuarios: UsuarioFila[]; esAdmin: boolean; yo: number; tope: number; daPerfiles?: readonly Perfil[] }) {
  const router = useRouter();
  const [nuevo, setNuevo] = useState({ nombre: "", email: "", perfil: (daPerfiles.includes("cocina") ? "cocina" : daPerfiles[0]) as Perfil });
  const [clave, setClave] = useState<{ email: string; clave: string } | null>(null);
  const [p, empezar] = useTransition();
  const [t, setT] = useState(String(tope));
  const activas = usuarios.filter((u) => u.activo).length;
  const lleno = !esAdmin && activas >= tope;
  const hacer = (f: () => Promise<{ ok: boolean; error?: string }>) => empezar(async () => { const r = await f(); if (!r.ok) toast.error(r.error ?? "Error"); else router.refresh(); });
  return (
    <div className="space-y-4">
      {clave && (
        <div className="rounded-xl border border-positivo/30 bg-positivo-suave p-3 text-sm" role="status">
          <p className="font-medium">Contraseña de {clave.email}:</p>
          <p className="my-1 font-mono text-base tracking-wider select-all">{clave.clave}</p>
          <p className="text-xs text-muted-foreground">Cópiala y dásela a la persona. No se volverá a mostrar. Entra en esta misma web.</p>
          <button className="mt-1 text-xs underline" onClick={() => setClave(null)}>Ya la he copiado</button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground"><b className="font-semibold text-foreground tabular-nums">{activas}</b> de <b className="font-semibold text-foreground tabular-nums">{tope}</b> personas activas</span>
        {esAdmin && (
          <span className="flex items-center gap-2">
            <Label htmlFor={`tope-${hotelId}`} className="text-xs">Máximo</Label>
            <Input id={`tope-${hotelId}`} className="h-9 w-16" inputMode="numeric" value={t} onChange={(e) => setT(e.target.value)} />
            {t !== String(tope) && <Button size="sm" variant="outline" disabled={p} onClick={() => hacer(() => guardarTope(hotelId, Number(t)))}>Guardar</Button>}
          </span>
        )}
      </div>
      {usuarios.length === 0 && <p className="text-sm text-muted-foreground">Nadie del hotel tiene acceso todavía.</p>}
      <ul className="divide-y">
        {usuarios.map((u) => {
          // Solo se toca a quien no tiene más permisos de los que tú puedes dar
          const tocable = esAdmin || (!u.puedeInvitar && u.id !== yo && daPerfiles.includes(u.perfil));
          return (
            <li key={u.id} className={`flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5 text-sm ${u.activo ? "" : "opacity-50"}`}>
              <span className="min-w-44 flex-1"><b className="font-medium">{u.nombre}</b><span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">{u.email}{u.ultimoAcceso ? ` · último acceso ${u.ultimoAcceso}` : " · nunca ha entrado"}</span></span>
              {tocable ? (
                <select aria-label={`Perfil de ${u.nombre}`} className={selPerfil} value={u.perfil} disabled={p} onChange={(e) => hacer(() => cambiarUsuario(u.id, { perfil: e.target.value as Perfil }))}>
                  {daPerfiles.map((x) => <option key={x} value={x}>{NOMBRE_PERFIL[x]}</option>)}
                </select>
              ) : <span className="rounded-full bg-muted px-2.5 py-1 text-xs">{NOMBRE_PERFIL[u.perfil]}</span>}
              {esAdmin && <label className="flex items-center gap-1.5 text-xs"><Switch aria-label={`${u.nombre} puede invitar`} checked={u.puedeInvitar} disabled={p} onCheckedChange={(v) => hacer(() => cambiarUsuario(u.id, { puedeInvitar: v }))} /> Puede invitar</label>}
              {tocable && <>
                <Button size="sm" variant="ghost" disabled={p} onClick={() => empezar(async () => { const r = await restablecerClave(u.id); if (!r.ok) toast.error(r.error); else setClave({ email: u.email, clave: r.clave }); })}><KeyRound className="size-4" /> Nueva clave</Button>
                <Button size="sm" variant="ghost" disabled={p} onClick={() => hacer(() => cambiarUsuario(u.id, { activo: !u.activo }))}>{u.activo ? "Quitar acceso" : "Dar acceso"}</Button>
              </>}
            </li>
          );
        })}
      </ul>
      {lleno ? <p className="rounded-xl bg-muted px-3 py-2.5 text-sm text-muted-foreground">Has llegado al máximo de personas. Si necesitas más, pídeselo a la central.</p> : (
        <div className="grid gap-2 rounded-xl bg-muted/60 p-3 sm:grid-cols-[1fr_1.2fr_auto_auto] sm:items-end">
          <div className="space-y-1"><Label className="text-xs">Nombre</Label><Input className="h-10" value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Ana García" /></div>
          <div className="space-y-1"><Label className="text-xs">Correo</Label><Input className="h-10" type="email" value={nuevo.email} onChange={(e) => setNuevo({ ...nuevo, email: e.target.value })} /></div>
          <div className="space-y-1"><Label className="text-xs">Perfil</Label>
            <select className={`${selPerfil} w-full`} value={nuevo.perfil} onChange={(e) => setNuevo({ ...nuevo, perfil: e.target.value as Perfil })}>
              {daPerfiles.map((x) => <option key={x} value={x}>{NOMBRE_PERFIL[x]}</option>)}
            </select></div>
          <Button className="h-10" disabled={p} onClick={() => empezar(async () => {
            const r = await crearUsuario({ ...nuevo, rol: "hotel", hotelId });
            if (!r.ok) { toast.error(r.error); return; }
            setClave({ email: nuevo.email, clave: r.clave });
            setNuevo({ nombre: "", email: "", perfil: (daPerfiles.includes("cocina") ? "cocina" : daPerfiles[0]) as Perfil });
            router.refresh();
          })}>Dar acceso</Button>
        </div>
      )}
      <ul className="space-y-1 text-xs text-muted-foreground">
        {PERFILES.map((x) => <li key={x}><b className="font-semibold text-foreground">{NOMBRE_PERFIL[x]}.</b> {DESCRIPCION_PERFIL[x]}</li>)}
      </ul>
    </div>
  );
}
