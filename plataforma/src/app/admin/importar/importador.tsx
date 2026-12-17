"use client";
// Importador: el archivo se lee en el navegador, se elige qué columna es cada dato y se envía por tandas.
import { useMemo, useState } from "react";
import Link from "next/link";
import * as XLSX from "xlsx";
import { CheckCircle2, FileSpreadsheet, ImageUp } from "lucide-react";
import { toast } from "sonner";
import { cerrarImportacion, fotoPorCodigo, importarBuffet, importarTanda, sugerir } from "@/app/acciones/importar";
import { Tarjeta } from "@/components/cabecera";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { aSlug } from "@/lib/formato";
import { reducirImagen } from "@/lib/reducir-imagen";

type Fila = Record<string, unknown>;
type Campo = { clave: string; etiqueta: string; grupo: string };
const TANDA = 300;
const sel = "h-9 w-full rounded-md border border-input bg-transparent px-2 text-sm";

export function Importador() {
  const [archivo, setArchivo] = useState<string>("");
  const [libro, setLibro] = useState<XLSX.WorkBook | null>(null);
  const [hoja, setHoja] = useState("");
  const [filas, setFilas] = useState<Fila[]>([]);
  const [mapeo, setMapeo] = useState<Record<string, string>>({});
  const [campos, setCampos] = useState<Campo[]>([]);
  const [op, setOp] = useState({ clave: "ean" as "ean" | "codigo" | "nombre_marca", modo: "crear_actualizar" as "crear_actualizar" | "solo_crear", nutricionPor: "g100" as "g100" | "ml100" | "ud", proveedor: "" });
  const [progreso, setProgreso] = useState<number | null>(null);
  const [resultado, setResultado] = useState<{ creados: number; actualizados: number; saltados: number; avisos: string[] } | null>(null);
  const [buffet, setBuffet] = useState({ menuNombre: "", hotelNombre: "", hotelSlug: "", prefijoCodigo: "" });

  const esBuffet = !!libro && libro.SheetNames.includes("Productos") && (() => {
    const f = XLSX.utils.sheet_to_json<Fila>(libro.Sheets.Productos, { defval: "" });
    return f.length > 0 && "racion" in f[0] && "nombre_es" in f[0];
  })();
  const cabeceras = useMemo(() => (filas.length ? Object.keys(filas[0]) : []), [filas]);
  const grupos = useMemo(() => [...new Set(campos.map((c) => c.grupo))], [campos]);
  const usados = new Set(Object.values(mapeo));

  async function abrir(f: File | undefined) {
    if (!f) return;
    setResultado(null);
    try {
      const l = XLSX.read(await f.arrayBuffer(), { type: "array", cellDates: true });
      setArchivo(f.name); setLibro(l);
      await elegirHoja(l, l.SheetNames.find((n) => n.toLowerCase().includes("product") || n.toLowerCase().includes("artic")) ?? l.SheetNames[0]);
    } catch {
      toast.error("No se ha podido leer el archivo. ¿Es un Excel (.xlsx/.xls) o un CSV?");
    }
  }
  async function elegirHoja(l: XLSX.WorkBook, n: string) {
    setHoja(n);
    const f = XLSX.utils.sheet_to_json<Fila>(l.Sheets[n], { defval: "" });
    setFilas(f);
    const r = await sugerir(f.length ? Object.keys(f[0]) : []);
    setMapeo(r.mapeo); setCampos(r.campos);
  }

  async function importar() {
    if (!Object.values(mapeo).includes("nombre")) { toast.error("Indica qué columna es el nombre del producto."); return; }
    const total = { creados: 0, actualizados: 0, saltados: 0, avisos: [] as string[] };
    setProgreso(0); setResultado(null);
    for (let i = 0; i < filas.length; i += TANDA) {
      const r = await importarTanda(filas.slice(i, i + TANDA), mapeo, { ...op, proveedor: op.proveedor || null }, i);
      if (!r.ok) { total.avisos.push(`Filas ${i + 2}–${Math.min(i + TANDA, filas.length) + 1}: ${r.error}`); }
      else { total.creados += r.r.creados; total.actualizados += r.r.actualizados; total.saltados += r.r.saltados; total.avisos.push(...r.r.avisos); }
      setProgreso(Math.min(100, Math.round(((i + TANDA) / filas.length) * 100)));
    }
    await cerrarImportacion(archivo, total);
    setResultado(total); setProgreso(null);
    toast.success("Importación terminada");
  }

  async function importarElBuffet() {
    if (!libro) return;
    setProgreso(0);
    const hojas: Record<string, Fila[]> = {};
    for (const n of ["Productos", "Categorias", "Textos"]) if (libro.SheetNames.includes(n)) hojas[n] = XLSX.utils.sheet_to_json<Fila>(libro.Sheets[n], { defval: "" });
    const r = await importarBuffet(hojas, buffet);
    setProgreso(null);
    if (!r.ok) { toast.error(r.error); return; }
    setResultado({ creados: r.articulos, actualizados: 0, saltados: 0, avisos: r.avisos });
    toast.success(`Importados ${r.articulos} productos y su menú`);
  }

  return (
    <Tarjeta titulo="1 · Ingredientes desde Excel o CSV" descripcion="Vale cualquier lista: la de un proveedor, la de compras, la ficha de un fabricante. Tú dices qué columna es cada dato.">
      <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-8 text-center hover:bg-accent/50">
        <FileSpreadsheet className="size-8 text-muted-foreground" />
        <span className="text-sm font-medium">{archivo || "Elegir archivo .xlsx, .xls o .csv"}</span>
        <span className="text-xs text-muted-foreground">{archivo ? `${filas.length} filas en la hoja «${hoja}»` : "Se lee en tu navegador; nada se guarda hasta que pulses Importar."}</span>
        <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { abrir(e.target.files?.[0]); e.target.value = ""; }} />
      </label>

      {libro && esBuffet && (
        <div className="mt-5 space-y-4 rounded-lg bg-azul-noche/5 p-4">
          <p className="text-sm"><b>Es el Excel de la web del buffet.</b> Se importará entero: productos con sus 10 idiomas, categorías y un menú listo. Si los productos ya existen (mismo código), se actualizan.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1"><Label className="text-xs">Nombre del menú</Label><Input value={buffet.menuNombre} onChange={(e) => setBuffet({ ...buffet, menuNombre: e.target.value })} placeholder="Desayuno buffet · Hotel" /></div>
            <div className="space-y-1"><Label className="text-xs">Prefijo de código (para no mezclar hoteles)</Label><Input value={buffet.prefijoCodigo} onChange={(e) => setBuffet({ ...buffet, prefijoCodigo: e.target.value.toUpperCase() })} placeholder="MAD-" /></div>
            <div className="space-y-1"><Label className="text-xs">Hotel al que asignarlo (opcional)</Label><Input value={buffet.hotelNombre} onChange={(e) => setBuffet({ ...buffet, hotelNombre: e.target.value, hotelSlug: aSlug(e.target.value.replace(/^catalonia\s+/i, "")) })} placeholder="Catalonia …" /></div>
            <div className="space-y-1"><Label className="text-xs">Dirección de su carta</Label><Input value={buffet.hotelSlug} onChange={(e) => setBuffet({ ...buffet, hotelSlug: e.target.value })} placeholder="atocha" /></div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={importarElBuffet} disabled={progreso !== null || !buffet.menuNombre.trim()}>{progreso !== null ? "Importando…" : "Importar Excel del buffet"}</Button>
            <span className="text-xs text-muted-foreground">¿Prefieres importarlo como lista normal? Usa el mapeo de abajo.</span>
          </div>
        </div>
      )}

      {libro && (
        <div className="mt-5 space-y-5">
          {libro.SheetNames.length > 1 && (
            <div className="max-w-xs space-y-1"><Label className="text-xs">Hoja</Label>
              <select className={sel} value={hoja} onChange={(e) => elegirHoja(libro, e.target.value)}>{libro.SheetNames.map((n) => <option key={n}>{n}</option>)}</select></div>
          )}
          <div>
            <p className="mb-2 text-sm font-medium">¿Qué es cada columna? <span className="font-normal text-muted-foreground">(las reconocidas ya vienen puestas)</span></p>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-sm">
                <thead className="bg-muted text-left text-xs"><tr><th className="p-2">Columna del archivo</th><th className="p-2">Ejemplo</th><th className="p-2">Guardar como</th></tr></thead>
                <tbody>
                  {cabeceras.map((c) => (
                    <tr key={c} className="border-t">
                      <td className="p-2 font-medium">{c}</td>
                      <td className="max-w-56 truncate p-2 text-muted-foreground">{String(filas.find((f) => f[c] !== "")?.[c] ?? "")}</td>
                      <td className="p-2">
                        <select className={sel} value={mapeo[c] ?? ""} onChange={(e) => setMapeo((m) => { const n = { ...m }; if (e.target.value) n[c] = e.target.value; else delete n[c]; return n; })}>
                          <option value="">— No importar —</option>
                          {grupos.map((g) => (
                            <optgroup key={g} label={g}>
                              {campos.filter((x) => x.grupo === g).map((x) => <option key={x.clave} value={x.clave} disabled={usados.has(x.clave) && mapeo[c] !== x.clave}>{x.etiqueta}</option>)}
                            </optgroup>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1"><Label className="text-xs">Reconocer los que ya existen por</Label>
              <select className={sel} value={op.clave} onChange={(e) => setOp({ ...op, clave: e.target.value as typeof op.clave })}>
                <option value="ean">EAN (código de barras)</option><option value="codigo">Código interno</option><option value="nombre_marca">Nombre + marca</option>
              </select></div>
            <div className="space-y-1"><Label className="text-xs">Si ya existe</Label>
              <select className={sel} value={op.modo} onChange={(e) => setOp({ ...op, modo: e.target.value as typeof op.modo })}>
                <option value="crear_actualizar">Actualizarlo con los datos del archivo</option><option value="solo_crear">Dejarlo como está</option>
              </select></div>
            <div className="space-y-1"><Label className="text-xs">Los valores nutricionales vienen</Label>
              <select className={sel} value={op.nutricionPor} onChange={(e) => setOp({ ...op, nutricionPor: e.target.value as typeof op.nutricionPor })}>
                <option value="g100">Por 100 g</option><option value="ml100">Por 100 ml</option><option value="ud">Por unidad</option>
              </select></div>
            <div className="space-y-1"><Label className="text-xs">Proveedor (si el archivo no lo trae)</Label><Input value={op.proveedor} onChange={(e) => setOp({ ...op, proveedor: e.target.value })} placeholder="Transgourmet" /></div>
          </div>
          <p className="text-xs text-muted-foreground">Todo lo importado o actualizado queda <b>sin verificar</b>: alguien con permiso debe revisarlo con la ficha del proveedor. Un alérgeno que no se entienda se marca como «contiene» por seguridad y sale en los avisos.</p>
          <div className="flex items-center gap-3">
            <Button onClick={importar} disabled={progreso !== null || !filas.length}>{progreso !== null ? `Importando… ${progreso}%` : `Importar ${filas.length} filas`}</Button>
            {progreso !== null && <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full bg-azul-noche transition-all" style={{ width: `${progreso}%` }} /></div>}
          </div>
        </div>
      )}

      {resultado && (
        <div className="mt-5 rounded-lg border border-positivo/30 bg-positivo-suave p-4 text-sm">
          <p className="flex items-center gap-2 font-medium"><CheckCircle2 className="size-4 text-positivo" /> {resultado.creados} nuevos · {resultado.actualizados} actualizados · {resultado.saltados} sin cambios</p>
          {resultado.avisos.length > 0 && (
            <details className="mt-2" open={resultado.avisos.length <= 10}>
              <summary className="cursor-pointer text-aviso">{resultado.avisos.length} avisos para revisar</summary>
              <ul className="mt-2 max-h-72 list-disc space-y-0.5 overflow-auto pl-5 text-xs">{resultado.avisos.map((a, i) => <li key={i}>{a}</li>)}</ul>
            </details>
          )}
          <Link href="/admin/articulos?verificado=no" className="mt-2 inline-block underline">Ver los ingredientes sin verificar</Link>
        </div>
      )}
    </Tarjeta>
  );
}

export function SubidaFotos() {
  const [log, setLog] = useState<{ ok: boolean; mensaje: string }[]>([]);
  const [hechas, setHechas] = useState<number | null>(null);
  const [total, setTotal] = useState(0);
  const [sobrescribir, setSobrescribir] = useState(false);

  async function subir(lista: FileList | null) {
    if (!lista?.length) return;
    const archivos = [...lista];
    setLog([]); setTotal(archivos.length); setHechas(0);
    // De una en una: así una foto que falle no para las demás
    for (const [i, f] of archivos.entries()) {
      const d = new FormData();
      d.set("archivo", new File([await reducirImagen(f, 1200)], f.name, { type: "image/jpeg" }));
      d.set("sobrescribir", sobrescribir ? "si" : "no");
      const r = await fotoPorCodigo(d).catch(() => ({ ok: false, mensaje: `${f.name}: error de conexión` }));
      setLog((l) => [...l, r]);
      setHechas(i + 1);
    }
  }
  const bien = log.filter((l) => l.ok).length;
  return (
    <Tarjeta titulo="2 · Fotos en bloque" descripcion="Nombra cada foto con el código o el EAN del ingrediente (p. ej. 8410000000123.jpg) y súbelas todas a la vez.">
      <div className="flex flex-wrap items-center gap-4">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium hover:bg-accent">
          <ImageUp className="size-4" /> Elegir fotos
          <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => { subir(e.target.files); e.target.value = ""; }} />
        </label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sobrescribir} onChange={(e) => setSobrescribir(e.target.checked)} /> Cambiar también las que ya tienen foto</label>
      </div>
      {hechas !== null && (
        <div className="mt-4 text-sm">
          <p className="font-medium">{hechas < total ? `Subiendo ${hechas + 1} de ${total}…` : `Terminado: ${bien} de ${total} asignadas`}</p>
          <ul className="mt-2 max-h-60 space-y-0.5 overflow-auto text-xs">{log.map((l, i) => <li key={i} className={l.ok ? "text-positivo" : "text-aviso"}>{l.mensaje}</li>)}</ul>
        </div>
      )}
    </Tarjeta>
  );
}
