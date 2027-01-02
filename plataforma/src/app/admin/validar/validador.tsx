"use client";
import { useEffect, useRef, useState } from "react";
import { ExternalLink, ImageOff, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { deshacer, responder, siguientes } from "@/app/acciones/validar";
import { IconoAlergeno } from "@/components/alergenos";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ALERGENOS, NOMBRE_ALERGENO, NOMBRE_NUTRIENTE, NUTRIENTES } from "@/lib/constantes";
import { cn } from "@/lib/utils";
import { DATOS, ENTERO, falta, type Dato, type ProductoPorValidar } from "@/lib/validar";

type Ficha = { id: number; datos: ProductoPorValidar };
type Cuenta = { vistos: number; valen: number; no_valen: number; quedan: number };
type Respuesta = "vale" | "no" | "duda";

const NADA = <span className="font-medium text-aviso">No disponible</span>;
const esWeb = (u: string) => /^https?:\/\//.test(u);

export function Validador({ inicial, cuentaInicial }: { inicial: Ficha[]; cuentaInicial: Cuenta }) {
  const [cola, setCola] = useState(inicial);
  const [cuenta, setCuenta] = useState(cuentaInicial);
  const [hechas, setHechas] = useState<{ ficha: Ficha; r: Respuesta }[]>([]);
  const [sinFoto, setSinFoto] = useState<number | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [marcas, setMarcas] = useState<Dato[]>([]);
  const [dx, setDx] = useState(0);
  const [saliendo, setSaliendo] = useState(0);
  const origen = useRef<{ x: number; y: number; arrastra: boolean } | null>(null);
  const escritura = useRef<Promise<unknown>>(Promise.resolve()); // una detrás de otra: deshacer nunca adelanta a guardar
  const pidiendo = useRef(false);

  const ficha = cola[0];
  const p = ficha?.datos;
  const faltaDato = (d: Dato) => !!p && (falta(p, d) || (d === "foto" && (sinFoto === ficha.id || !esWeb(p.foto))));

  // Antes de que se acaben, se piden más
  useEffect(() => {
    if (cola.length > 8 || pidiendo.current || cuenta.quedan <= cola.length) return;
    pidiendo.current = true;
    escritura.current.then(() => siguientes(cola.map((f) => f.id)))
      .then((mas) => setCola((c) => [...c, ...mas.filter((m) => !c.some((f) => f.id === m.id))]))
      .catch(() => toast.error("No se han podido cargar más productos. Recarga la página."))
      .finally(() => { pidiendo.current = false; });
  }, [cola, cuenta.quedan]);

  const suma = (r: Respuesta, n: 1 | -1) => setCuenta((c) => ({
    vistos: c.vistos + n, quedan: c.quedan - n, valen: c.valen + (r === "vale" ? n : 0), no_valen: c.no_valen + (r === "no" ? n : 0),
  }));

  function vota(r: Respuesta, motivos: string[] = []) {
    if (!ficha || saliendo) return;
    const f = ficha;
    setAbierto(false);
    setSaliendo(r === "vale" ? 1 : r === "no" ? -1 : 2);
    setTimeout(() => {
      setCola((c) => c.filter((x) => x.id !== f.id));
      setHechas((h) => [...h, { ficha: f, r }]);
      suma(r, 1);
      setSaliendo(0);
      setDx(0);
    }, 200);
    escritura.current = escritura.current.then(() => responder(f.id, r, motivos)).catch(() => ({ ok: false, error: "Comprueba la conexión." }))
      .then((res) => {
        if (res.ok) return;
        toast.error(`No se ha guardado «${f.datos.nombre}». ${res.error ?? ""}`);
        setHechas((h) => h.filter((x) => x.ficha.id !== f.id));
        setCola((c) => [f, ...c.filter((x) => x.id !== f.id)]);
        suma(r, -1);
      });
  }

  function atras() {
    const u = hechas.at(-1);
    if (!u || saliendo) return;
    setHechas((h) => h.slice(0, -1));
    escritura.current = escritura.current.then(() => deshacer(u.ficha.id)).catch(() => ({ ok: false, error: "Comprueba la conexión." }))
      .then((res) => {
        if (!res.ok) { toast.error(res.error ?? "No se ha podido deshacer."); return; }
        setCola((c) => [u.ficha, ...c.filter((x) => x.id !== u.ficha.id)]);
        suma(u.r, -1);
      });
  }

  /** «No vale»: lo que falta ya sale marcado. */
  function pregunta() {
    setDx(0);
    setMarcas(DATOS.map(([d]) => d).filter(faltaDato));
    setAbierto(true);
  }

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (abierto || !ficha) return;
      if (e.key === "ArrowRight") vota("vale");
      if (e.key === "ArrowLeft") { e.preventDefault(); pregunta(); }
    };
    addEventListener("keydown", tecla);
    return () => removeEventListener("keydown", tecla);
  });

  const juzgados = cuenta.valen + cuenta.no_valen;
  const nutrientes = p ? NUTRIENTES.filter((n) => p.nutricion[n] != null) : [];
  const alergenos = p ? ALERGENOS.filter((a) => p.alergenos[a]) : [];

  return (
    <div className="mx-auto flex h-[calc(100dvh-8.25rem)] max-w-xl flex-col gap-2.5 lg:h-[calc(100dvh-4rem)]">
      <h1 className="sr-only">Validar productos</h1>
      <div className="flex justify-between text-sm text-muted-foreground tabular-nums" aria-live="polite">
        <span>{cuenta.vistos} vistos</span>
        {juzgados > 0 && <span>Valen {Math.round((cuenta.valen / juzgados) * 100)} %</span>}
      </div>

      <div className="relative min-h-0 flex-1">
        {!p ? (
          <div className="grid h-full place-content-center gap-1 rounded-2xl bg-card p-6 text-center shadow-tarjeta">
            <p className="text-lg font-semibold">{cuenta.quedan > 0 ? "Cargando más…" : "Por ahora no hay más"}</p>
            {cuenta.quedan <= 0 && <p className="text-sm text-muted-foreground">El Mac trae más productos cada pocos minutos.</p>}
          </div>
        ) : (
          <article
            key={ficha.id}
            className="absolute inset-0 touch-pan-y select-none overflow-y-auto overscroll-contain rounded-2xl bg-card p-4 shadow-tarjeta motion-reduce:!transition-none sm:p-5"
            style={{
              transform: saliendo === 2 ? "translateY(-110%)" : saliendo ? `translateX(${saliendo * 130}%) rotate(${saliendo * 10}deg)` : dx ? `translateX(${dx}px) rotate(${dx / 28}deg)` : undefined,
              transition: dx && !saliendo ? "none" : "transform .2s",
            }}
            onPointerDown={(e) => { if (!e.button && !(e.target as HTMLElement).closest("a,summary")) origen.current = { x: e.clientX, y: e.clientY, arrastra: false }; }}
            onPointerMove={(e) => {
              const o = origen.current;
              if (!o) return;
              const d = e.clientX - o.x;
              if (!o.arrastra) {
                if (Math.abs(e.clientY - o.y) > 10 && Math.abs(e.clientY - o.y) > Math.abs(d)) { origen.current = null; return; }
                if (Math.abs(d) < 10) return;
                o.arrastra = true;
                e.currentTarget.setPointerCapture(e.pointerId);
              }
              setDx(d);
            }}
            onPointerUp={() => {
              const arrastraba = origen.current?.arrastra;
              origen.current = null;
              if (!arrastraba) return;
              if (dx > 90) vota("vale"); else if (dx < -90) pregunta(); else setDx(0);
            }}
            onPointerCancel={() => { origen.current = null; setDx(0); }}
          >
            {Math.abs(dx) > 20 && (
              <span className={cn("absolute left-1/2 top-4 z-10 -translate-x-1/2 rounded-xl border-2 bg-card px-4 py-1.5 text-lg font-semibold", dx > 0 ? "border-positivo text-positivo" : "border-negativo text-negativo")}>
                {dx > 0 ? "Vale" : "No vale"}
              </span>
            )}
            {faltaDato("foto") ? (
              <div className="grid h-28 place-content-center justify-items-center gap-1 rounded-xl bg-muted text-sm"><ImageOff className="size-5 text-muted-foreground" aria-hidden />{sinFoto === ficha.id ? <span className="font-medium text-aviso">La foto no carga</span> : <span className="font-medium text-aviso">Sin foto</span>}</div>
            ) : (
              // Foto de la web de origen: se mira, no se copia
              <img src={p.foto.replace(/^http:/, "https:")} alt="" draggable={false} referrerPolicy="no-referrer" onError={() => setSinFoto(ficha.id)} className="h-[22dvh] min-h-28 w-full object-contain" />
            )}
            <h2 className="mt-3 text-xl font-semibold leading-tight [overflow-wrap:anywhere]">{p.nombre || NADA}</h2>
            <p className="mt-0.5 text-[15px]">{p.fabricante || <span className="font-medium text-aviso">Fabricante no disponible</span>}{p.formato && <span className="text-muted-foreground"> · {p.formato}</span>}</p>

            <h3 className="mt-3 text-[13px] font-semibold text-muted-foreground">Alérgenos</h3>
            {alergenos.length ? (
              <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1.5 text-sm">
                {alergenos.map((a) => <li key={a} className="flex items-center gap-1.5"><IconoAlergeno a={a} nivel={p.alergenos[a]!} tam={22} />{NOMBRE_ALERGENO[a]}{p.alergenos[a] === "T" && <span className="text-muted-foreground">(trazas)</span>}</li>)}
              </ul>
            ) : <p className="mt-0.5 text-sm">{NADA}</p>}

            <h3 className="mt-3 text-[13px] font-semibold text-muted-foreground">Valores nutricionales {p.por === "ml100" ? "por 100 ml" : "por 100 g"}</h3>
            {nutrientes.length ? (
              <dl className="mt-1 grid grid-cols-4 gap-x-2 gap-y-1.5">
                {nutrientes.map((n) => <div key={n} className="flex flex-col-reverse"><dt className="text-xs text-muted-foreground">{NOMBRE_NUTRIENTE[n].replace(" (g)", "")}</dt><dd className="text-[15px] font-semibold tabular-nums">{p.nutricion[n]!.toLocaleString("es")}{n !== "kcal" && " g"}</dd></div>)}
              </dl>
            ) : <p className="mt-0.5 text-sm">{NADA}</p>}

            {p.ingredientes && <details className="mt-2 text-sm"><summary className="flex min-h-11 cursor-pointer items-center font-medium">Ver ingredientes</summary><p className="[overflow-wrap:anywhere]">{p.ingredientes}</p></details>}
            <p className="text-sm text-muted-foreground">
              {esWeb(p.web) ? <a href={p.web} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 underline underline-offset-2">{p.fuente}<ExternalLink className="size-3.5 shrink-0" aria-hidden /></a> : p.fuente}
            </p>
          </article>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <Button variant="outline" className="h-14 border-2 border-negativo bg-transparent text-base font-semibold text-negativo hover:text-negativo" disabled={!p} onClick={pregunta}>No vale</Button>
        <Button className="h-14 bg-positivo text-base font-semibold hover:bg-positivo/90" disabled={!p} onClick={() => vota("vale")}>Vale</Button>
      </div>
      <div className="flex justify-between">
        <Button variant="ghost" className="h-11" disabled={!hechas.length} onClick={atras}><Undo2 />Deshacer</Button>
        <Button variant="ghost" className="h-11" disabled={!p} onClick={() => vota("duda")}>No lo sé</Button>
      </div>

      <Sheet open={abierto} onOpenChange={setAbierto}>
        <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-xl gap-0 overflow-y-auto rounded-t-3xl p-5">
          <SheetHeader className="p-0 pb-3 text-left"><SheetTitle className="text-xl">¿Qué dato falla?</SheetTitle><SheetDescription>{DATOS.some(([d]) => faltaDato(d)) ? "Lo que no tiene ya está marcado." : "Marca uno o varios."}</SheetDescription></SheetHeader>
          <div className="grid gap-2">
            {DATOS.map(([d, nombre]) => {
              const on = marcas.includes(d);
              return (
                <button key={d} type="button" role="checkbox" aria-checked={on} onClick={() => setMarcas((m) => on ? m.filter((x) => x !== d) : [...m, d])}
                  className={cn("flex min-h-13 items-center gap-3 rounded-xl px-4 text-left font-medium ring-1 ring-inset ring-border", on && "bg-accent ring-2 ring-primary")}>
                  <span className={cn("grid size-5.5 shrink-0 place-items-center rounded-md text-sm ring-2 ring-inset ring-muted-foreground/60", on && "bg-primary text-primary-foreground ring-primary")} aria-hidden>{on && "✓"}</span>
                  <span className="flex-1">{nombre}</span>
                  <span className={cn("text-sm", faltaDato(d) ? "font-semibold text-aviso" : "text-muted-foreground")}>{faltaDato(d) ? "Falta" : on ? "Está mal" : ""}</span>
                </button>
              );
            })}
          </div>
          <Button className="mt-4 h-14 text-base font-semibold" disabled={!marcas.length} onClick={() => vota("no", marcas.map((d) => `${faltaDato(d) ? "falta" : "mal"}:${d}`))}>Guardar</Button>
          <Button variant="outline" className="mt-2 h-14 border-2 border-negativo text-base font-semibold text-negativo hover:text-negativo" onClick={() => vota("no", [ENTERO])}>Descartar el producto entero</Button>
        </SheetContent>
      </Sheet>
    </div>
  );
}
