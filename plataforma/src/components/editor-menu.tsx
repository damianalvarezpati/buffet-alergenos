"use client";
// Editor de un menú: productos (ingredientes o platos) con el nombre que ve el cliente, su categoría y su ración.
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronDown, ChevronUp, EyeOff, X } from "lucide-react";
import { toast } from "sonner";
import { guardarMenu, type LineaMenu } from "@/app/acciones/menus";
import { datosBaseLineas, type BaseLinea } from "@/app/acciones/menus-datos";
import { leerRacion, nutricionDe } from "@/lib/calculo";
import { num } from "@/lib/formato";
import type { Textos, Unidad } from "@/lib/constantes";
import { BuscadorCatalogo } from "./buscador";
import { CirculosAlergenos } from "./alergenos";
import { EditorIdiomas } from "./editor-textos";
import type { Categoria } from "./formulario-articulo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export interface LineaEditor extends LineaMenu { clave: string; base: BaseLinea }

export function EditorMenu({ menuId, nombre: n0, descripcion: d0, lineas: l0, categorias, hotelId = null, soloLineas = false }: {
  menuId: number; nombre: string; descripcion: string | null; lineas: LineaEditor[]; categorias: Categoria[];
  hotelId?: number | null; soloLineas?: boolean;
}) {
  const router = useRouter();
  const [nombre, setNombre] = useState(n0);
  const [descripcion, setDescripcion] = useState(d0 ?? "");
  const [lineas, setLineas] = useState(l0);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [filtro, setFiltro] = useState("");
  const [guardando, empezar] = useTransition();
  const [tocado, setTocado] = useState(false);
  const excluir = useMemo(() => new Set(lineas.map((l) => `${l.articuloId ? "articulo" : "plato"}-${l.articuloId ?? l.platoId}`)), [lineas]);

  const cambiar = (clave: string, c: Partial<LineaEditor>) => { setLineas((ls) => ls.map((l) => (l.clave === clave ? { ...l, ...c } : l))); setTocado(true); };
  const mover = (i: number, d: -1 | 1) => setLineas((ls) => { const c = [...ls]; const j = i + d; if (j < 0 || j >= c.length) return ls; [c[i], c[j]] = [c[j], c[i]]; setTocado(true); return c; });

  async function anadir(tipo: "articulo" | "plato", id: number) {
    const [b] = await datosBaseLineas([{ tipo, id }], hotelId);
    if (!b) return;
    // Ración propuesta: por unidad si se sabe el peso; si no, 1 ud o 100 g según la base de los valores
    const g = b.calculo?.gramaje;
    const racion: Pick<LineaEditor, "racionTexto" | "racionCantidad" | "racionUnidad"> =
      tipo === "plato" ? { racionTexto: "", racionCantidad: 1, racionUnidad: "ud" }
        : g ? { racionTexto: `1 ud (${g} ${b.calculo!.nutricionPor === "ml100" ? "ml" : "g"})`, racionCantidad: 1, racionUnidad: "ud" }
          : b.calculo?.nutricionPor === "ud" ? { racionTexto: "1 ud", racionCantidad: 1, racionUnidad: "ud" }
            : { racionTexto: "", racionCantidad: null, racionUnidad: null };
    const nueva: LineaEditor = {
      clave: `n${Date.now()}`, id: null, articuloId: tipo === "articulo" ? id : null, platoId: tipo === "plato" ? id : null,
      nombres: {}, descripciones: {}, categoriaId: b.categoriaId, activo: true, base: b, ...racion,
    };
    setLineas((ls) => [...ls, nueva]);
    setTocado(true);
    if (!racion.racionCantidad) setAbierta(nueva.clave);
  }

  function guardar() {
    const sinRacion = lineas.filter((l) => !l.racionCantidad || !l.racionUnidad);
    empezar(async () => {
      const r = await guardarMenu(menuId, {
        nombre, descripcion: descripcion || null,
        lineas: lineas.map(({ clave: _c, base: _b, ...l }) => l),
      });
      if (!r.ok) { toast.error(r.error); return; }
      toast.success(sinRacion.length ? `Guardado. Ojo: ${sinRacion.length} producto(s) sin ración: no mostrarán calorías.` : "Menú guardado");
      setTocado(false);
      router.refresh();
    });
  }

  const visibles = lineas.filter((l) => !filtro || (l.nombres.es || l.base.nombre).toLowerCase().includes(filtro.toLowerCase()));
  const nombreCat = (id: number | null) => categorias.find((c) => c.id === id);

  return (
    <div className="space-y-5 pb-24">
      {!soloLineas && (
        <section className="grid gap-4 rounded-xl bg-card p-4 shadow-tarjeta sm:grid-cols-2 sm:p-5">
          <div className="space-y-1.5"><Label>Nombre del menú</Label><Input value={nombre} onChange={(e) => { setNombre(e.target.value); setTocado(true); }} /></div>
          <div className="space-y-1.5"><Label>Descripción (interna)</Label><Textarea rows={1} className="min-h-9" value={descripcion} onChange={(e) => { setDescripcion(e.target.value); setTocado(true); }} /></div>
        </section>
      )}

      <section className="rounded-xl bg-card p-4 shadow-tarjeta sm:p-5">
        <div className="mb-4 grid gap-2 md:grid-cols-[1.4fr_1fr]">
          <BuscadorCatalogo hotelId={hotelId} excluir={excluir} onElegir={(r) => anadir(r.tipo, r.id)} placeholder="Añadir al menú: busca ingrediente o plato…" />
          {lineas.length > 8 && <Input value={filtro} onChange={(e) => setFiltro(e.target.value)} placeholder={`Filtrar los ${lineas.length} productos del menú…`} />}
        </div>
        {lineas.length === 0 && <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">El menú está vacío. Busca arriba un ingrediente o un plato para añadirlo.</p>}
        <ul className="divide-y">
          {visibles.map((l) => {
            const i = lineas.indexOf(l);
            const cat = nombreCat(l.categoriaId);
            const cantidad = l.racionCantidad && l.racionUnidad ? { cantidad: l.racionCantidad, unidad: l.racionUnidad as Unidad } : null;
            const kcal = !cantidad ? null : l.base.calculo ? nutricionDe(l.base.calculo, cantidad)?.kcal ?? null
              : l.base.porRacion ? (l.base.porRacion.kcal ?? 0) * (cantidad.unidad === "ud" ? cantidad.cantidad : 1) : null;
            const abiertaEsta = abierta === l.clave;
            return (
              <li key={l.clave} className="py-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="size-10 shrink-0 overflow-hidden rounded-md bg-muted">{ }{l.base.fotoUrl && <img src={l.base.fotoUrl} alt="" className="size-full object-cover" />}</span>
                  <button type="button" onClick={() => setAbierta(abiertaEsta ? null : l.clave)} className="min-w-40 flex-1 text-left">
                    <span className="block text-sm font-medium">
                      {l.nombres.es || l.base.nombres.es || l.base.nombre}
                      {l.platoId && <span className="ml-1.5 rounded bg-azul-noche/10 px-1 text-[10px] font-semibold uppercase text-azul-noche">Plato</span>}
                      {!l.activo && <span className="ml-1.5 rounded bg-muted px-1 text-[10px] font-semibold uppercase text-muted-foreground"><EyeOff className="mr-0.5 inline size-3" />Oculto</span>}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {cat ? `${cat.icono} ${cat.nombre}` : "Sin categoría"} · {l.racionTexto || (cantidad ? `${cantidad.cantidad} ${cantidad.unidad}` : <span className="text-aviso">sin ración</span>)}{kcal !== null ? ` · ${num(kcal, 0)} kcal` : ""}
                    </span>
                  </button>
                  <CirculosAlergenos alergenos={l.base.alergenos} tam={18} vacio="" />
                  <div className="flex items-center">
                    <Button type="button" size="icon" variant="ghost" aria-label="Subir" onClick={() => mover(i, -1)} disabled={!!filtro}><ArrowUp className="size-4" /></Button>
                    <Button type="button" size="icon" variant="ghost" aria-label="Bajar" onClick={() => mover(i, 1)} disabled={!!filtro}><ArrowDown className="size-4" /></Button>
                    <Button type="button" size="icon" variant="ghost" aria-label="Editar" onClick={() => setAbierta(abiertaEsta ? null : l.clave)}>{abiertaEsta ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}</Button>
                    <Button type="button" size="icon" variant="ghost" aria-label="Quitar del menú" onClick={() => { setLineas((ls) => ls.filter((x) => x.clave !== l.clave)); setTocado(true); }}><X className="size-4" /></Button>
                  </div>
                </div>
                {abiertaEsta && (
                  <div className="mt-3 space-y-4 rounded-lg bg-muted/60 p-3">
                    <p className="text-xs text-muted-foreground">Base: <b>{l.base.nombre}</b>{l.base.detalle ? ` · ${l.base.detalle}` : ""}</p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="space-y-1 sm:col-span-2"><Label className="text-xs">Nombre que ve el cliente (español)</Label>
                        <Input value={l.nombres.es ?? ""} placeholder={l.base.nombres.es || l.base.nombre} onChange={(e) => cambiar(l.clave, { nombres: { ...l.nombres, es: e.target.value } })} /></div>
                      <div className="space-y-1 sm:col-span-2"><Label className="text-xs">Categoría en la carta</Label>
                        <select value={l.categoriaId ?? ""} onChange={(e) => cambiar(l.clave, { categoriaId: e.target.value ? Number(e.target.value) : null })} className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm">
                          <option value="">Sin categoría</option>{categorias.map((c) => <option key={c.id} value={c.id}>{c.icono} {c.nombre}</option>)}
                        </select></div>
                      <div className="space-y-1 sm:col-span-2"><Label className="text-xs">Ración tal como se muestra</Label>
                        <Input value={l.racionTexto ?? ""} placeholder="1 ud (60 g) · 30 g · 1 taza (200 ml)"
                          onChange={(e) => {
                            const t = e.target.value;
                            // Si el texto dice la cantidad, se rellena sola para el cálculo
                            const r = leerRacion(t);
                            cambiar(l.clave, { racionTexto: t, ...(r ? { racionCantidad: r.cantidad, racionUnidad: r.unidad } : {}) });
                          }} /></div>
                      <div className="space-y-1"><Label className="text-xs">Cantidad (para calcular)</Label>
                        <Input inputMode="decimal" value={l.racionCantidad ?? ""} onChange={(e) => cambiar(l.clave, { racionCantidad: e.target.value ? Number(e.target.value.replace(",", ".")) : null })} /></div>
                      <div className="space-y-1"><Label className="text-xs">Unidad</Label>
                        <select value={l.racionUnidad ?? ""} onChange={(e) => cambiar(l.clave, { racionUnidad: (e.target.value || null) as Unidad | null })} className="h-9 w-full rounded-md border border-input bg-card px-2 text-sm">
                          <option value="">—</option><option value="g">g</option><option value="ml">ml</option><option value="ud">{l.platoId ? "raciones" : "ud"}</option>
                        </select></div>
                    </div>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!l.activo} onChange={(e) => cambiar(l.clave, { activo: !e.target.checked })} /> {hotelId ? "Ocultar de momento (sin quitarlo del menú)" : "Ocultar de momento en todos los hoteles (sin quitarlo del menú)"}</label>
                    <EditorIdiomas nombres={l.nombres} descripciones={l.descripciones} nombrePlaceholder={l.base.nombres as Textos}
                      onChange={(n, d) => cambiar(l.clave, { nombres: n as Record<string, string>, descripciones: d as Record<string, string> })} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 px-4 py-3 backdrop-blur lg:left-56">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-3">
          <span className="mr-auto text-sm text-muted-foreground">{lineas.length} productos{tocado ? " · cambios sin guardar" : ""}</span>
          <Button type="button" onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar menú"}</Button>
        </div>
      </div>
    </div>
  );
}
