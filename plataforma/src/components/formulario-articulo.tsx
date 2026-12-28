"use client";
// Ficha de un ingrediente. La usan el administrador (catálogo central) y cada hotel (sus extras).
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { borrarArticulo, guardarArticulo, type DatosArticulo } from "@/app/acciones/articulos";
import { Tarjeta } from "./cabecera";
import { SelectorAlergenos } from "./alergenos";
import { EditorIdiomas } from "./editor-textos";
import { SubirFoto } from "./subir-foto";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { NOMBRE_BASE, NOMBRE_NUTRIENTE, NUTRIENTES, type BaseNutricion, type Nutriente } from "@/lib/constantes";

export interface Categoria { id: number; nombre: string; icono: string }

export function FormularioArticulo({ id, inicial, categorias, puedeVerificar, verificadoPor, volver, hotelId = null, usos, sinBorrar = false }: {
  id: number | null; inicial: DatosArticulo; categorias: Categoria[]; puedeVerificar: boolean;
  verificadoPor?: string | null; volver: string; hotelId?: number | null;
  usos?: React.ReactNode;
  /** Un hotel con permiso de edición de algo de la central no lo puede borrar. */
  sinBorrar?: boolean;
}) {
  const router = useRouter();
  const [d, setD] = useState<DatosArticulo>(inicial);
  const [guardando, empezar] = useTransition();
  const [tocado, setTocado] = useState(false);
  const poner = <K extends keyof DatosArticulo>(k: K, v: DatosArticulo[K]) => { setD((x) => ({ ...x, [k]: v })); setTocado(true); };
  /** Cambiar algo que afecta a la seguridad desmarca «verificado». */
  const ponerSensible = <K extends keyof DatosArticulo>(k: K, v: DatosArticulo[K]) => {
    setD((x) => ({ ...x, [k]: v, verificado: false }));
    setTocado(true);
  };

  function guardar() {
    empezar(async () => {
      const r = await guardarArticulo(id, d, hotelId);
      if (!r.ok) { toast.error(r.error); return; }
      if (r.aviso) toast.warning(r.aviso); else toast.success("Guardado");
      setTocado(false);
      if (id === null) router.replace(`${volver}/${r.id}`); else router.refresh();
    });
  }

  function borrar() {
    if (!id || !confirm(`¿Borrar «${d.nombre}»? No se puede deshacer.`)) return;
    empezar(async () => {
      const r = await borrarArticulo(id);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Borrado");
      router.replace(volver);
    });
  }

  const txt = (k: keyof DatosArticulo) => (d[k] as string | null) ?? "";
  const num = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

  return (
    <div className="space-y-5 pb-24">
      <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
        <Tarjeta titulo="Datos del artículo">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="nombre">Nombre interno (como se compra)</Label>
              <Input id="nombre" value={d.nombre} onChange={(e) => poner("nombre", e.target.value)} placeholder="Croissant de mantequilla 60 g" />
            </div>
            <Campo etiqueta="Marca" valor={txt("marca")} onChange={(v) => poner("marca", v || null)} />
            <Campo etiqueta="Proveedor" valor={txt("proveedor")} onChange={(v) => poner("proveedor", v || null)} />
            <Campo etiqueta="EAN / código de barras" valor={txt("ean")} onChange={(v) => poner("ean", v || null)} />
            <Campo etiqueta="Ref. del proveedor" valor={txt("refProveedor")} onChange={(v) => poner("refProveedor", v || null)} />
            <Campo etiqueta="Código interno" valor={txt("codigo")} onChange={(v) => poner("codigo", v || null)} />
            <Campo etiqueta="Formato de compra" valor={txt("formato")} onChange={(v) => poner("formato", v || null)} placeholder="Caja de 48 uds" />
            <div className="space-y-1.5">
              <Label>Gramaje por unidad</Label>
              <div className="flex gap-2">
                <Input inputMode="decimal" value={d.gramaje ?? ""} onChange={(e) => ponerSensible("gramaje", num(e.target.value))} placeholder="60" />
                <select value={d.unidad} onChange={(e) => poner("unidad", e.target.value as "g" | "ml")} className="h-9 rounded-md border border-input bg-transparent px-2 text-sm">
                  <option value="g">g</option><option value="ml">ml</option>
                </select>
              </div>
            </div>
            <Campo etiqueta="Vida útil (días)" valor={d.vidaUtilDias?.toString() ?? ""} onChange={(v) => poner("vidaUtilDias", v ? Math.round(Number(v)) : null)} inputMode="numeric" />
            <Campo etiqueta="Conservación" valor={txt("conservacion")} onChange={(v) => poner("conservacion", v || null)} placeholder="Congelado −18 °C" />
            <div className="space-y-1.5">
              <Label>Categoría por defecto</Label>
              <select value={d.categoriaId ?? ""} onChange={(e) => poner("categoriaId", e.target.value ? Number(e.target.value) : null)} className="h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm">
                <option value="">Sin categoría</option>
                {categorias.map((c) => <option key={c.id} value={c.id}>{c.icono} {c.nombre}</option>)}
              </select>
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label>Ingredientes (de la etiqueta)</Label>
              <Textarea value={txt("ingredientes")} onChange={(e) => poner("ingredientes", e.target.value || null)} rows={3} />
            </div>
            <Campo etiqueta="Ficha técnica (enlace)" valor={txt("fichaUrl")} onChange={(v) => poner("fichaUrl", v || null)} placeholder="https://…" className="sm:col-span-2" />
          </div>
        </Tarjeta>

        <div className="space-y-5">
          <Tarjeta titulo="Foto">
            <SubirFoto url={d.fotoUrl ?? null} onChange={(u) => poner("fotoUrl", u)} carpeta="fotos/articulos" />
          </Tarjeta>
          <Tarjeta titulo="Verificación" descripcion="Solo cocina, tras comprobarlo con la ficha del proveedor.">
            <label className="flex items-start gap-3">
              <Switch checked={d.verificado} disabled={!puedeVerificar && !d.verificado} onCheckedChange={(v) => poner("verificado", v)} />
              <span className="text-sm">
                {d.verificado ? <><ShieldCheck className="mr-1 inline size-4 text-positivo" />Verificado{verificadoPor ? ` por ${verificadoPor}` : ""}</> : "Pendiente de verificar"}
                {!puedeVerificar && <span className="block text-xs text-muted-foreground">Tu usuario no puede verificar.</span>}
              </span>
            </label>
            <label className="mt-4 flex items-center gap-3 text-sm">
              <Switch checked={d.activo} onCheckedChange={(v) => poner("activo", v)} /> Activo (si no, desaparece de todas las cartas)
            </label>
          </Tarjeta>
          {usos}
        </div>
      </div>

      <Tarjeta titulo="Alérgenos" descripcion="Los 14 de declaración obligatoria en la UE.">
        <SelectorAlergenos valor={d.alergenos as DatosArticulo["alergenos"]} onChange={(v) => ponerSensible("alergenos", v)} />
      </Tarjeta>

      <div className="grid gap-5 lg:grid-cols-2">
        <Tarjeta titulo="Valores nutricionales">
          <div className="mb-3 flex flex-wrap gap-2">
            {(Object.keys(NOMBRE_BASE) as BaseNutricion[]).map((b) => (
              <button type="button" key={b} onClick={() => ponerSensible("nutricionPor", b)}
                className={`rounded-full border px-3 py-1 text-sm ${d.nutricionPor === b ? "border-azul-noche bg-azul-noche text-white" : "hover:bg-accent"}`}>{NOMBRE_BASE[b]}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {NUTRIENTES.map((n) => (
              <div key={n} className="space-y-1">
                <Label className="text-xs">{NOMBRE_NUTRIENTE[n]}</Label>
                <Input inputMode="decimal" value={(d.nutricion as Record<Nutriente, number>)[n] ?? ""}
                  onChange={(e) => {
                    const v = num(e.target.value);
                    const nut = { ...d.nutricion } as Record<Nutriente, number>;
                    if (v === null || Number.isNaN(v)) delete nut[n]; else nut[n] = v;
                    ponerSensible("nutricion", nut);
                  }} />
              </div>
            ))}
          </div>
          {d.nutricionPor !== "ud" && !d.gramaje && <p className="mt-3 text-xs text-muted-foreground">Sin gramaje por unidad, en los menús la ración tendrá que ir en gramos o ml.</p>}
        </Tarjeta>
        <Tarjeta titulo="Dietas">
          <div className="space-y-3 text-sm">
            <label className="flex items-center gap-3"><Switch checked={d.carneOPescado} onCheckedChange={(v) => ponerSensible("carneOPescado", v)} /> Lleva carne o pescado</label>
            <label className="flex items-center gap-3"><Switch checked={d.cerdo} onCheckedChange={(v) => ponerSensible("cerdo", v)} /> Lleva cerdo</label>
            <label className="flex items-center gap-3"><Switch checked={d.otroOrigenAnimal} onCheckedChange={(v) => ponerSensible("otroOrigenAnimal", v)} /> Otro origen animal (miel, gelatina…)</label>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Con esto y los alérgenos, la carta calcula sola vegetariano, vegano y sin cerdo. «Sin azúcar» sale de los azúcares (≤ 0,5 g por 100 g).</p>
        </Tarjeta>
      </div>

      <Tarjeta titulo="Nombre en la carta" descripcion="Lo que verá el cliente. Cada menú puede cambiarlo si quiere.">
        <EditorIdiomas
          nombres={d.nombres as Record<string, string>} descripciones={d.descripciones as Record<string, string>}
          nombrePlaceholder={{ es: d.nombre }}
          onChange={(n, ds) => { poner("nombres", n as Record<string, string>); poner("descripciones", ds as Record<string, string>); }}
        />
      </Tarjeta>

      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-card/95 px-4 py-3 backdrop-blur lg:left-56">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {id !== null && !sinBorrar && <Button type="button" variant="ghost" onClick={borrar} disabled={guardando} className="text-negativo"><Trash2 className="size-4" /> Borrar</Button>}
          </div>
          <div className="flex items-center gap-3">
            {tocado && <span className="hidden text-sm text-muted-foreground sm:inline">Cambios sin guardar</span>}
            <Button type="button" variant="outline" onClick={() => router.push(volver)}>Volver</Button>
            <Button type="button" onClick={guardar} disabled={guardando}>{guardando ? "Guardando…" : "Guardar"}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Campo({ etiqueta, valor, onChange, placeholder, className, inputMode }: {
  etiqueta: string; valor: string; onChange: (v: string) => void; placeholder?: string; className?: string;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
}) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label>{etiqueta}</Label>
      <Input value={valor} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} inputMode={inputMode} />
    </div>
  );
}
