"use client";
// Piezas de la ficha de un hotel. Las usan el administrador (/admin/hoteles/[id]) y el propio hotel (/hotel).
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowDown, ArrowUp, Eye, EyeOff, KeyRound, X } from "lucide-react";
import { toast } from "sonner";
import { asignarMenus, cambiarUsuario, crearUsuario, guardarHotel, ocultarLinea, restablecerClave, type DatosHotel } from "@/app/acciones/hoteles";
import { CirculosAlergenos } from "./alergenos";
import { SubirFoto } from "./subir-foto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import type { MapaAlergenos } from "@/lib/constantes";
import { EditorIdiomas } from "./editor-textos";

export function DatosHotelFormulario({ id, inicial, esAdmin }: { id: number; inicial: DatosHotel; esAdmin: boolean }) {
  const router = useRouter();
  const [d, setD] = useState(inicial);
  const [p, empezar] = useTransition();
  const cambiaSlug = d.slug !== inicial.slug;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5"><Label>Nombre</Label><Input value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} /></div>
        <div className="space-y-1.5"><Label>Ciudad</Label><Input value={d.ciudad ?? ""} onChange={(e) => setD({ ...d, ciudad: e.target.value || null })} /></div>
        <div className="space-y-1.5 sm:col-span-2">
          <Label>Dirección de la carta</Label>
          <div className="flex items-center gap-1 text-sm"><span className="text-muted-foreground">/h/</span><Input value={d.slug} disabled={!esAdmin} onChange={(e) => setD({ ...d, slug: e.target.value })} /></div>
          {cambiaSlug && <p className="text-xs text-negativo">Si cambias la dirección, los QR ya impresos dejarán de funcionar.</p>}
        </div>
      </div>
      <div className="space-y-1.5"><Label>Logo del hotel (horizontal, fondo transparente)</Label><SubirFoto url={d.logoUrl ?? null} onChange={(u) => setD({ ...d, logoUrl: u })} carpeta="logos" cuadrada={false} etiqueta="Logo" /></div>
      <div className="space-y-1.5">
        <Label>Título y subtítulo de la portada (si se dejan vacíos, se usan los de siempre)</Label>
        <EditorIdiomas nombres={d.textos.titulo ?? {}} descripciones={d.textos.subtitulo ?? {}}
          onChange={(t, s) => setD({ ...d, textos: { titulo: t as Record<string, string>, subtitulo: s as Record<string, string> } })} />
      </div>
      {esAdmin && <label className="flex items-center gap-3 text-sm"><Switch checked={d.activo} onCheckedChange={(v) => setD({ ...d, activo: v })} /> Carta activa (si no, el QR muestra un error)</label>}
      <Button disabled={p} onClick={() => empezar(async () => {
        if (cambiaSlug && !confirm("Vas a cambiar la dirección: los QR impresos dejarán de funcionar. ¿Seguir?")) return;
        const r = await guardarHotel(id, d);
        if (!r.ok) toast.error(r.error); else { toast.success("Datos guardados"); router.refresh(); }
      })}>{p ? "Guardando…" : "Guardar datos"}</Button>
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

export interface LineaPanel { itemId: number; menuNombre: string; propio: boolean; oculto: boolean; nombre: string; categoria: string; racion: string; alergenos: MapaAlergenos; verificado: boolean; fotoUrl: string | null }

/** La carta del hotel tal como la ve el cliente, con la opción de ocultar productos de los menús compartidos. */
export function CartaDelHotel({ hotelId, lineas }: { hotelId: number; lineas: LineaPanel[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [p, empezar] = useTransition();
  const filtradas = useMemo(() => lineas.filter((l) => !q || l.nombre.toLowerCase().includes(q.toLowerCase())), [lineas, q]);
  const visibles = lineas.filter((l) => !l.oculto).length;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar en la carta…" className="max-w-xs" />
        <span className="text-sm text-muted-foreground">{visibles} visibles · {lineas.length - visibles} ocultos</span>
      </div>
      <ul className="divide-y">
        {filtradas.map((l) => (
          <li key={l.itemId} className={`flex items-center gap-3 py-2 ${l.oculto ? "opacity-45" : ""}`}>
            <span className="size-9 shrink-0 overflow-hidden rounded-md bg-muted">{ }{l.fotoUrl && <img src={l.fotoUrl} alt="" className="size-full object-cover" />}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{l.nombre}{!l.verificado && <span className="ml-1.5 rounded bg-aviso-suave px-1 text-[10px] font-semibold uppercase text-aviso">Sin verificar</span>}</span>
              <span className="block truncate text-xs text-muted-foreground">{l.categoria} · {l.racion || "sin ración"} · {l.propio ? "extra propio" : l.menuNombre}</span>
            </span>
            <CirculosAlergenos alergenos={l.alergenos} tam={16} vacio="" />
            {!l.propio && (
              <Button size="sm" variant="ghost" disabled={p} onClick={() => empezar(async () => {
                const r = await ocultarLinea(hotelId, l.itemId, !l.oculto, l.nombre);
                if (!r.ok) toast.error(r.error); else router.refresh();
              })}>{l.oculto ? <><Eye className="size-4" /> Mostrar</> : <><EyeOff className="size-4" /> Ocultar</>}</Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface UsuarioFila { id: number; nombre: string; email: string; puedeVerificar: boolean; activo: boolean; ultimoAcceso: string | null }

export function UsuariosDelHotel({ hotelId, usuarios, puedeGestionar }: { hotelId: number; usuarios: UsuarioFila[]; puedeGestionar: boolean }) {
  const router = useRouter();
  const [nuevo, setNuevo] = useState({ nombre: "", email: "", puedeVerificar: false });
  const [clave, setClave] = useState<{ email: string; clave: string } | null>(null);
  const [p, empezar] = useTransition();
  return (
    <div className="space-y-4">
      {clave && (
        <div className="rounded-lg border border-positivo/30 bg-positivo-suave p-3 text-sm">
          <p className="font-medium">Contraseña de {clave.email}:</p>
          <p className="my-1 font-mono text-base tracking-wider select-all">{clave.clave}</p>
          <p className="text-xs text-muted-foreground">Cópiala y dásela a la persona. No se volverá a mostrar.</p>
          <button className="mt-1 text-xs underline" onClick={() => setClave(null)}>Ya la he copiado</button>
        </div>
      )}
      {usuarios.length === 0 && <p className="text-sm text-muted-foreground">Nadie del hotel tiene acceso todavía.</p>}
      <ul className="divide-y">
        {usuarios.map((u) => (
          <li key={u.id} className={`flex flex-wrap items-center gap-3 py-2 text-sm ${u.activo ? "" : "opacity-50"}`}>
            <span className="min-w-40 flex-1"><b className="font-medium">{u.nombre}</b><span className="block text-xs text-muted-foreground">{u.email}{u.ultimoAcceso ? ` · último acceso ${u.ultimoAcceso}` : " · nunca ha entrado"}</span></span>
            {puedeGestionar && <>
              <label className="flex items-center gap-1.5 text-xs"><Switch checked={u.puedeVerificar} onCheckedChange={(v) => empezar(async () => { const r = await cambiarUsuario(u.id, { puedeVerificar: v }); if (!r.ok) toast.error(r.error); else router.refresh(); })} /> Verifica</label>
              <Button size="sm" variant="ghost" disabled={p} onClick={() => empezar(async () => { const r = await restablecerClave(u.id); if (!r.ok) toast.error(r.error); else setClave({ email: u.email, clave: r.clave }); })}><KeyRound className="size-4" /> Nueva clave</Button>
              <Button size="sm" variant="ghost" disabled={p} onClick={() => empezar(async () => { const r = await cambiarUsuario(u.id, { activo: !u.activo }); if (!r.ok) toast.error(r.error); else router.refresh(); })}>{u.activo ? "Desactivar" : "Activar"}</Button>
            </>}
          </li>
        ))}
      </ul>
      {puedeGestionar && (
        <div className="grid gap-2 rounded-lg bg-muted/60 p-3 sm:grid-cols-[1fr_1.2fr_auto_auto] sm:items-end">
          <div className="space-y-1"><Label className="text-xs">Nombre</Label><Input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Jefa de cocina" /></div>
          <div className="space-y-1"><Label className="text-xs">Correo</Label><Input type="email" value={nuevo.email} onChange={(e) => setNuevo({ ...nuevo, email: e.target.value })} /></div>
          <label className="flex h-9 items-center gap-1.5 text-xs"><Switch checked={nuevo.puedeVerificar} onCheckedChange={(v) => setNuevo({ ...nuevo, puedeVerificar: v })} /> Puede verificar</label>
          <Button disabled={p} onClick={() => empezar(async () => {
            const r = await crearUsuario({ ...nuevo, rol: "hotel", hotelId });
            if (!r.ok) { toast.error(r.error); return; }
            setClave({ email: nuevo.email, clave: r.clave });
            setNuevo({ nombre: "", email: "", puedeVerificar: false });
            router.refresh();
          })}>Dar acceso</Button>
        </div>
      )}
    </div>
  );
}
