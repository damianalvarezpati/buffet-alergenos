"use client";
// Ficha de un producto propio del hotel (lo que compra o hace él y no le da la central).
// Pensada para el móvil: bloques uno debajo de otro y el botón de guardar fijo abajo.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { borrarArticulo, guardarArticulo, type DatosArticulo } from "@/app/acciones/articulos";
import { ponerEnCarta, type EnCarta } from "@/app/acciones/carta-hotel";
import { SelectorAlergenos } from "./alergenos";
import { EditorIdiomas } from "./editor-textos";
import { SubirFoto } from "./subir-foto";
import type { Categoria } from "./formulario-articulo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { NOMBRE_NUTRIENTE, NUTRIENTES, type BaseNutricion, type Nutriente, type Unidad } from "@/lib/constantes";
import { cn } from "@/lib/utils";

const BASES: { v: BaseNutricion; t: string }[] = [{ v: "g100", t: "100 g" }, { v: "ml100", t: "100 ml" }, { v: "ud", t: "1 unidad" }];

/** Bloque con número y título: así se ve en qué paso va uno. */
export function Bloque({ n, titulo, ayuda, children, className }: { n?: number; titulo: string; ayuda?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl bg-card p-4 shadow-tarjeta sm:p-5", className)}>
      <div className="mb-4 flex items-start gap-3">
        {n !== undefined && <span className="grid size-7 shrink-0 place-items-center rounded-full bg-azul-noche/10 text-[13px] font-semibold text-azul-noche">{n}</span>}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold">{titulo}</h2>
          {ayuda && <p className="text-sm text-muted-foreground">{ayuda}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

/** Segmentado: elegir una entre pocas opciones. */
export function Segmentado<T extends string>({ opciones, valor, onChange }: { opciones: { v: T; t: string }[]; valor: T; onChange: (v: T) => void }) {
  return (
    <div className="grid rounded-xl bg-muted p-1" style={{ gridTemplateColumns: `repeat(${opciones.length}, 1fr)` }} role="radiogroup">
      {opciones.map((o) => (
        <button key={o.v} type="button" role="radio" aria-checked={valor === o.v} onClick={() => onChange(o.v)}
          className={cn("min-h-10 rounded-lg px-2 text-sm transition-colors", valor === o.v ? "bg-azul-noche font-medium text-white shadow-sm" : "text-foreground/80 hover:bg-card")}>
          {o.t}
        </button>
      ))}
    </div>
  );
}

/** Familia (categoría de la carta) en fichas con su icono. */
export function SelectorFamilia({ categorias, valor, onChange }: { categorias: Categoria[]; valor: number | null; onChange: (v: number | null) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {categorias.map((c) => (
        <button key={c.id} type="button" onClick={() => onChange(valor === c.id ? null : c.id)} aria-pressed={valor === c.id}
          className={cn("flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
            valor === c.id ? "border-azul-noche bg-azul-noche text-white" : "bg-card hover:bg-accent")}>
          <span aria-hidden>{c.icono}</span>{c.nombre}
        </button>
      ))}
    </div>
  );
}

/** Ración que se sirve: lo que ve el cliente («1 ud (60 g)») y con lo que se calculan los valores. */
export function SelectorRacion({ valor, onChange, gramaje, unidadBase }: {
  valor: Pick<EnCarta, "racionTexto" | "racionCantidad" | "racionUnidad">; onChange: (v: Pick<EnCarta, "racionTexto" | "racionCantidad" | "racionUnidad">) => void;
  gramaje?: number | null; unidadBase?: "g" | "ml";
}) {
  const texto = (c: number | null, u: Unidad | null) => !c || !u ? "" : u === "ud" ? `${c} ud${gramaje ? ` (${c * gramaje} ${unidadBase ?? "g"})` : ""}` : `${c} ${u}`;
  const poner = (c: number | null, u: Unidad | null) => onChange({ racionCantidad: c, racionUnidad: u, racionTexto: texto(c, u) });
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Input inputMode="decimal" className="h-11 w-24 text-base" value={valor.racionCantidad ?? ""} placeholder="1"
          onChange={(e) => { const n = Number(e.target.value.replace(",", ".")); poner(e.target.value === "" || !Number.isFinite(n) ? null : n, valor.racionUnidad ?? "ud"); }} aria-label="Cantidad de la ración" />
        <div className="flex-1">
          <Segmentado opciones={[{ v: "ud", t: "ud" }, { v: "g", t: "g" }, { v: "ml", t: "ml" }]} valor={(valor.racionUnidad ?? "ud") as Unidad} onChange={(u) => poner(valor.racionCantidad ?? 1, u)} />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs text-muted-foreground">Así lo verá el cliente</Label>
        <Input value={valor.racionTexto ?? ""} onChange={(e) => onChange({ ...valor, racionTexto: e.target.value })} placeholder="1 ud (60 g)" />
      </div>
    </div>
  );
}

export function FormularioProducto({ hotelId, id, inicial, enCarta: carta0, categorias, puedeVerificar, verificadoPor, volver }: {
  hotelId: number; id: number | null; inicial: DatosArticulo; enCarta: EnCarta; categorias: Categoria[];
  puedeVerificar: boolean; verificadoPor?: string | null; volver: string;
}) {
  const router = useRouter();
  const [d, setD] = useState<DatosArticulo>(inicial);
  const [carta, setCarta] = useState<EnCarta>(carta0);
  const [mas, setMas] = useState(false);
  const [idiomas, setIdiomas] = useState(false);
  const [guardando, empezar] = useTransition();
  const poner = <K extends keyof DatosArticulo>(k: K, v: DatosArticulo[K]) => setD((x) => ({ ...x, [k]: v }));
  // Tocar alérgenos o valores quita la verificación: alguien tiene que volver a comprobarlo
  const sensible = <K extends keyof DatosArticulo>(k: K, v: DatosArticulo[K]) => setD((x) => ({ ...x, [k]: v, verificado: false }));
  const nombre = d.nombres?.es ?? d.nombre;
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

  function guardar() {
    if (!nombre.trim()) { toast.error("Ponle un nombre."); return; }
    empezar(async () => {
      const r = await guardarArticulo(id, { ...d, nombre: nombre.trim(), nombres: { ...d.nombres, es: nombre.trim() }, categoriaId: carta.categoriaId }, hotelId);
      if (!r.ok) { toast.error(r.error); return; }
      const c = await ponerEnCarta(hotelId, "articulo", r.id, carta);
      if (!c.ok) { toast.error(c.error); router.replace(`${volver}/${r.id}`); return; }
      if (r.aviso) toast.warning(r.aviso); else toast.success(carta.mostrar ? "Guardado y en tu carta" : "Guardado");
      if (id === null) router.replace(`/hotel/articulos/${r.id}`); else router.refresh();
    });
  }
  function borrar() {
    if (!id || !confirm(`¿Borrar «${nombre}»? Sale de tu carta y no se puede deshacer.`)) return;
    empezar(async () => {
      await ponerEnCarta(hotelId, "articulo", id, { ...carta, mostrar: false });
      const r = await borrarArticulo(id);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Borrado");
      router.replace(volver);
    });
  }

  return (
    <div className="pb-28">
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          <Bloque n={1} titulo="Foto">
            <SubirFoto url={d.fotoUrl ?? null} onChange={(u) => poner("fotoUrl", u)} carpeta="fotos/hoteles" />
          </Bloque>

          <Bloque n={2} titulo="Lo básico">
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="nombre">Nombre</Label>
                <Input id="nombre" className="h-11 text-base" value={nombre} placeholder="Tarta de queso casera"
                  onChange={(e) => setD((x) => ({ ...x, nombre: e.target.value, nombres: { ...x.nombres, es: e.target.value } }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Familia</Label>
                <SelectorFamilia categorias={categorias} valor={carta.categoriaId} onChange={(v) => setCarta({ ...carta, categoriaId: v })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="desc">Descripción <span className="font-normal text-muted-foreground">(opcional)</span></Label>
                <Textarea id="desc" rows={2} value={d.descripciones?.es ?? ""} onChange={(e) => poner("descripciones", { ...d.descripciones, es: e.target.value })} placeholder="Con base de galleta y frutos rojos" />
              </div>
              <div className="space-y-1.5">
                <Label>Peso de una unidad <span className="font-normal text-muted-foreground">(si se sirve por piezas)</span></Label>
                <div className="flex gap-2">
                  <Input inputMode="decimal" className="h-11 w-28 text-base" value={d.gramaje ?? ""} placeholder="60" onChange={(e) => sensible("gramaje", num(e.target.value))} />
                  <div className="w-40"><Segmentado opciones={[{ v: "g", t: "g" }, { v: "ml", t: "ml" }]} valor={d.unidad as "g" | "ml"} onChange={(v) => poner("unidad", v)} /></div>
                </div>
              </div>
            </div>
          </Bloque>

          <Bloque n={3} titulo="En tu carta">
            <label className="flex items-center justify-between gap-3">
              <span><span className="block text-sm font-medium">Mostrar en mi carta</span><span className="text-sm text-muted-foreground">Lo verán tus clientes al escanear el QR.</span></span>
              <Switch checked={carta.mostrar} onCheckedChange={(v) => setCarta({ ...carta, mostrar: v })} />
            </label>
            {carta.mostrar && (
              <div className="mt-4 space-y-1.5 border-t pt-4">
                <Label>Ración que se sirve</Label>
                <SelectorRacion gramaje={d.gramaje} unidadBase={d.unidad as "g" | "ml"} valor={carta} onChange={(v) => setCarta({ ...carta, ...v })} />
              </div>
            )}
          </Bloque>
        </div>

        <div className="space-y-4">
          <Bloque n={4} titulo="Alérgenos" ayuda="Toca cada uno: No → Contiene → Trazas.">
            <SelectorAlergenos valor={d.alergenos as DatosArticulo["alergenos"]} onChange={(v) => sensible("alergenos", v)} sinAyuda />
          </Bloque>

          <Bloque n={5} titulo="Valores nutricionales">
            <div className="mb-3 space-y-1.5">
              <Label className="text-xs text-muted-foreground">Los valores son por</Label>
              <Segmentado opciones={BASES} valor={d.nutricionPor as BaseNutricion} onChange={(v) => sensible("nutricionPor", v)} />
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {NUTRIENTES.map((n) => (
                <div key={n} className="space-y-1">
                  <Label className="text-xs">{NOMBRE_NUTRIENTE[n]}</Label>
                  <Input inputMode="decimal" className="h-11 text-base tabular-nums" value={(d.nutricion as Record<Nutriente, number>)[n] ?? ""}
                    onChange={(e) => {
                      const v = num(e.target.value);
                      const nut = { ...d.nutricion } as Record<Nutriente, number>;
                      if (v === null || Number.isNaN(v)) delete nut[n]; else nut[n] = v;
                      sensible("nutricion", nut);
                    }} />
                </div>
              ))}
            </div>
          </Bloque>

          <Bloque n={6} titulo="Dietas" ayuda="Con esto la carta marca sola vegetariano, vegano y sin cerdo.">
            <div className="space-y-3">
              {([["carneOPescado", "Lleva carne o pescado"], ["cerdo", "Lleva cerdo"], ["otroOrigenAnimal", "Otro origen animal (miel, gelatina…)"]] as const).map(([k, t]) => (
                <label key={k} className="flex min-h-10 items-center justify-between gap-3 text-sm">{t}<Switch checked={d[k]} onCheckedChange={(v) => sensible(k, v)} /></label>
              ))}
            </div>
          </Bloque>

          <Bloque titulo="Verificación">
            <label className="flex items-center justify-between gap-3">
              <span className="text-sm">
                {d.verificado ? <><ShieldCheck className="mr-1 inline size-4 text-positivo" />Verificado{verificadoPor ? ` por ${verificadoPor}` : ""}</> : "Pendiente de verificar"}
                <span className="block text-muted-foreground">{puedeVerificar ? "Márcalo cuando lo hayas comprobado con la etiqueta o la receta." : "Lo verifica el responsable de cocina."}</span>
              </span>
              <Switch checked={d.verificado} disabled={!puedeVerificar} onCheckedChange={(v) => poner("verificado", v)} />
            </label>
          </Bloque>

          <section className="rounded-2xl bg-card shadow-tarjeta">
            <button type="button" onClick={() => setMas(!mas)} className="flex min-h-12 w-full items-center justify-between px-4 text-sm font-medium sm:px-5" aria-expanded={mas}>
              Más datos (marca, proveedor, etiqueta) <ChevronDown className={cn("size-4 transition-transform", mas && "rotate-180")} />
            </button>
            {mas && (
              <div className="grid gap-3 border-t p-4 sm:grid-cols-2 sm:p-5">
                {([["marca", "Marca"], ["proveedor", "Proveedor"], ["ean", "Código de barras"], ["conservacion", "Conservación"]] as const).map(([k, t]) => (
                  <div key={k} className="space-y-1"><Label className="text-xs">{t}</Label><Input value={(d[k] as string | null) ?? ""} onChange={(e) => poner(k, e.target.value || null)} /></div>
                ))}
                <div className="space-y-1 sm:col-span-2"><Label className="text-xs">Ingredientes (de la etiqueta o la receta)</Label><Textarea rows={3} value={d.ingredientes ?? ""} onChange={(e) => poner("ingredientes", e.target.value || null)} /></div>
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-card shadow-tarjeta">
            <button type="button" onClick={() => setIdiomas(!idiomas)} className="flex min-h-12 w-full items-center justify-between px-4 text-sm font-medium sm:px-5" aria-expanded={idiomas}>
              Nombre en otros idiomas <ChevronDown className={cn("size-4 transition-transform", idiomas && "rotate-180")} />
            </button>
            {idiomas && (
              <div className="border-t p-4 sm:p-5">
                <EditorIdiomas nombres={d.nombres as Record<string, string>} descripciones={d.descripciones as Record<string, string>}
                  onChange={(n, ds) => setD((x) => ({ ...x, nombres: n as Record<string, string>, descripciones: ds as Record<string, string> }))} />
              </div>
            )}
          </section>
        </div>
      </div>

      <BarraGuardar guardando={guardando} onGuardar={guardar} onCancelar={() => router.push(volver)} onBorrar={id !== null ? borrar : undefined} />
    </div>
  );
}

/** Barra fija abajo con la acción principal al alcance del pulgar. */
export function BarraGuardar({ guardando, onGuardar, onCancelar, onBorrar, texto = "Guardar" }: {
  guardando: boolean; onGuardar: () => void; onCancelar: () => void; onBorrar?: () => void; texto?: string;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:left-56">
      <div className="mx-auto flex max-w-6xl items-center gap-2">
        {onBorrar && <Button type="button" variant="outline" onClick={onBorrar} disabled={guardando} className="h-11 border-negativo/40 text-negativo hover:text-negativo"><Trash2 className="size-4" /><span className="hidden sm:inline">Borrar</span></Button>}
        <span className="flex-1" />
        <Button type="button" variant="outline" className="h-11" onClick={onCancelar}>Cancelar</Button>
        <Button type="button" className="h-11 min-w-32" onClick={onGuardar} disabled={guardando}>{guardando ? "Guardando…" : texto}</Button>
      </div>
    </div>
  );
}
