"use client";
// Editor de un plato: ingredientes con su cantidad por ración, y el resultado calculado al momento.
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ShieldCheck, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { articulosParaPlato, borrarPlato, guardarPlato, type ArticuloEnPlato, type DatosPlato } from "@/app/acciones/platos";
import { calcularPlato, nutricionDe } from "@/lib/calculo";
import { NOMBRE_NUTRIENTE, NUTRIENTES, type Unidad } from "@/lib/constantes";
import { num } from "@/lib/formato";
import { Tarjeta } from "./cabecera";
import { BuscadorCatalogo } from "./buscador";
import { CirculosAlergenos, SelectorAlergenos } from "./alergenos";
import { EditorIdiomas } from "./editor-textos";
import { SubirFoto } from "./subir-foto";
import type { Categoria } from "./formulario-articulo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ponerEnCarta, type EnCarta } from "@/app/acciones/carta-hotel";
import { SelectorRacion } from "./formulario-producto";

interface Linea { articulo: ArticuloEnPlato; cantidad: number; unidad: Unidad }

export function FormularioPlato({ id, inicial, lineasIniciales, categorias, volver, hotelId = null, usos, rutaFicha, carta: carta0 }: {
  id: number | null; inicial: Omit<DatosPlato, "ingredientes">; lineasIniciales: Linea[]; categorias: Categoria[];
  volver: string; hotelId?: number | null; usos?: React.ReactNode;
  /** Dónde abrir el plato recién creado (por defecto, dentro de «volver»). */
  rutaFicha?: string;
  /** Si es un plato propio de un hotel: si sale en su carta y con qué ración. */
  carta?: EnCarta;
}) {
  const [carta, setCarta] = useState<EnCarta | undefined>(carta0);
  const router = useRouter();
  const [d, setD] = useState(inicial);
  const [lineas, setLineas] = useState<Linea[]>(lineasIniciales);
  const [guardando, empezar] = useTransition();
  const calc = useMemo(() => calcularPlato(lineas), [lineas]);
  const excluir = useMemo(() => new Set(lineas.map((l) => `articulo-${l.articulo.id}`)), [lineas]);

  async function anadir(articuloId: number) {
    const [a] = await articulosParaPlato([articuloId], hotelId);
    if (!a) return;
    // Unidad por defecto: si los valores van por unidad, en unidades; si no, en gramos/ml
    const unidad: Unidad = a.nutricionPor === "ud" ? "ud" : a.nutricionPor === "ml100" ? "ml" : "g";
    setLineas((ls) => [...ls, { articulo: a, cantidad: unidad === "ud" ? 1 : 0, unidad }]);
  }

  function guardar() {
    empezar(async () => {
      const r = await guardarPlato(id, { ...d, ingredientes: lineas.map((l) => ({ articuloId: l.articulo.id, cantidad: l.cantidad, unidad: l.unidad })) }, hotelId);
      if (!r.ok) { toast.error(r.error); return; }
      if (carta && hotelId !== null) {
        const c = await ponerEnCarta(hotelId, "plato", r.id, { ...carta, categoriaId: d.categoriaId });
        if (!c.ok) toast.error(c.error);
      }
      toast.success(carta?.mostrar ? "Plato guardado y en tu carta" : "Plato guardado");
      if (id === null) router.replace(`${rutaFicha ?? volver}/${r.id}`); else router.refresh();
    });
  }
  function borrar() {
    if (!id || !confirm(`¿Borrar el plato «${d.nombre}»?`)) return;
    empezar(async () => {
      if (carta && hotelId !== null) await ponerEnCarta(hotelId, "plato", id, { ...carta, mostrar: false });
      const r = await borrarPlato(id);
      if (!r.ok) { toast.error(r.error!); return; }
      router.replace(volver);
    });
  }

  return (
    <div className="space-y-5 pb-24">
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Tarjeta titulo="Receta (cantidades por ración)" descripcion="Añade los ingredientes del catálogo y cuánto lleva una ración.">
          <div className="mb-4">
            <BuscadorCatalogo tipos={["articulo"]} hotelId={hotelId} excluir={excluir} onElegir={(r) => anadir(r.id)} placeholder="Añadir ingrediente: busca por nombre, marca o EAN…" />
          </div>
          {lineas.length === 0 && <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">Todavía no hay ingredientes.</p>}
          <ul className="divide-y">
            {lineas.map((l, i) => {
              const n = nutricionDe(l.articulo, l);
              return (
                <li key={l.articulo.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <div className="min-w-40 flex-1">
                    <p className="text-sm font-medium">{l.articulo.nombre} {!l.articulo.verificado && <span className="ml-1 rounded bg-aviso-suave px-1 text-[10px] font-semibold uppercase text-aviso">Sin verificar</span>}</p>
                    <p className="text-xs text-muted-foreground">{l.articulo.detalle || "—"}{n ? ` · ${num(n.kcal, 0)} kcal` : " · sin valores calculables"}</p>
                  </div>
                  <CirculosAlergenos alergenos={l.articulo.alergenos} tam={18} vacio="" />
                  <div className="flex items-center gap-1.5">
                    <Input className="w-20" inputMode="decimal" value={l.cantidad || ""} placeholder="0"
                      onChange={(e) => setLineas((ls) => ls.map((x, j) => j === i ? { ...x, cantidad: Number(e.target.value.replace(",", ".")) || 0 } : x))} />
                    <select value={l.unidad} onChange={(e) => setLineas((ls) => ls.map((x, j) => j === i ? { ...x, unidad: e.target.value as Unidad } : x))}
                      className="h-9 rounded-md border border-input bg-transparent px-2 text-sm">
                      <option value="g">g</option><option value="ml">ml</option><option value="ud">ud</option>
                    </select>
                    <Button type="button" size="icon" variant="ghost" aria-label="Quitar" onClick={() => setLineas((ls) => ls.filter((_, j) => j !== i))}><X className="size-4" /></Button>
                  </div>
                </li>
              );
            })}
          </ul>
        </Tarjeta>

        <div className="space-y-5">
          {carta && (
            <Tarjeta titulo="En tu carta">
              <label className="flex items-center justify-between gap-3">
                <span><span className="block text-sm font-medium">Mostrar en mi carta</span><span className="text-sm text-muted-foreground">Lo verán tus clientes al escanear el QR.</span></span>
                <Switch checked={carta.mostrar} onCheckedChange={(v) => setCarta({ ...carta, mostrar: v })} />
              </label>
              {carta.mostrar && <div className="mt-4 border-t pt-4"><Label className="mb-1.5 block">Ración que se sirve</Label><SelectorRacion valor={carta} onChange={(v) => setCarta({ ...carta, ...v })} /></div>}
            </Tarjeta>
          )}
          <Tarjeta titulo="Resultado por ración">
            <SelectorAlergenos valor={calc.alergenos} soloLectura />
            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              {NUTRIENTES.map((n) => (
                <div key={n} className="rounded-md bg-muted px-1 py-2">
                  <span className="block text-sm font-medium tabular-nums">{calc.nutricion ? num(calc.nutricion[n], n === "kcal" ? 0 : 1) : "—"}</span>
                  <span className="text-[10px] text-muted-foreground">{NOMBRE_NUTRIENTE[n]}</span>
                </div>
              ))}
            </div>
            {lineas.length > 0 && !calc.nutricion && <p className="mt-2 flex gap-1.5 text-xs text-aviso"><AlertTriangle className="size-3.5 shrink-0" />Algún ingrediente no tiene gramaje o valores para esa unidad; los valores no se pueden calcular.</p>}
            <p className="mt-3 text-sm">{calc.verificado ? <><ShieldCheck className="mr-1 inline size-4 text-positivo" />Todos los ingredientes verificados</> : <span className="text-aviso">Hay ingredientes sin verificar: la carta lo mostrará como «pendiente de verificación».</span>}</p>
          </Tarjeta>
          {usos}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Tarjeta titulo="Datos del plato">
          <div className="space-y-4">
            <div className="space-y-1.5"><Label>Nombre interno</Label><Input value={d.nombre} onChange={(e) => setD({ ...d, nombre: e.target.value })} placeholder="Tortilla de patata" /></div>
            <div className="space-y-1.5">
              <Label>Categoría por defecto</Label>
              <select value={d.categoriaId ?? ""} onChange={(e) => setD({ ...d, categoriaId: e.target.value ? Number(e.target.value) : null })} className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm">
                <option value="">Sin categoría</option>
                {categorias.map((c) => <option key={c.id} value={c.id}>{c.icono} {c.nombre}</option>)}
              </select>
            </div>
            <div className="space-y-1.5"><Label>Notas para cocina</Label><Textarea value={d.notas ?? ""} onChange={(e) => setD({ ...d, notas: e.target.value || null })} rows={3} /></div>
            <label className="flex items-center gap-3 text-sm"><Switch checked={d.activo} onCheckedChange={(v) => setD({ ...d, activo: v })} /> Activo</label>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Foto"><SubirFoto url={d.fotoUrl ?? null} onChange={(u) => setD({ ...d, fotoUrl: u })} carpeta="fotos/platos" /></Tarjeta>
      </div>

      <Tarjeta titulo="Nombre en la carta">
        <EditorIdiomas nombres={d.nombres} descripciones={d.descripciones} nombrePlaceholder={{ es: d.nombre }} onChange={(n, ds) => setD({ ...d, nombres: n as Record<string, string>, descripciones: ds as Record<string, string> })} />
      </Tarjeta>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 px-4 py-3 backdrop-blur lg:left-56">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div>{id !== null && <Button type="button" variant="ghost" onClick={borrar} disabled={guardando} className="text-negativo"><Trash2 className="size-4" /> Borrar</Button>}</div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={() => router.push(volver)}>Volver</Button>
            <Button type="button" onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
