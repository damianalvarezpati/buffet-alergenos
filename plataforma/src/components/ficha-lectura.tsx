// Ficha para mirar (sin editar) un producto que da la central.
import Link from "next/link";
import { ArrowLeft, Building2, ShieldCheck } from "lucide-react";
import { SelectorAlergenos } from "./alergenos";
import { NOMBRE_BASE, NOMBRE_NUTRIENTE, NUTRIENTES, type BaseNutricion, type MapaAlergenos, type Nutricion } from "@/lib/constantes";
import { num } from "@/lib/formato";

export function FichaLectura({ nombre, fotoUrl, alergenos, nutricion, nutricionPor, ingredientes, verificado, detalle, volver, receta, propio }: {
  nombre: string; fotoUrl: string | null; alergenos: MapaAlergenos; nutricion: Nutricion | null; nutricionPor: BaseNutricion | "racion";
  ingredientes?: string | null; verificado: boolean; detalle?: string; volver: string; receta?: { nombre: string; cantidad: string }[];
  /** Lo creó el propio hotel (y quien mira no tiene permiso para cambiarlo). */
  propio?: boolean;
}) {
  return (
    <div className="space-y-4">
      <Link href={volver} className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="size-4" /> Volver</Link>
      <div className="flex items-center gap-4">
        <span className="size-20 shrink-0 overflow-hidden rounded-2xl bg-muted sm:size-24">{fotoUrl && <img src={fotoUrl} alt="" className="size-full object-cover" />}</span>
        <div className="min-w-0">
          <h1 className="text-xl font-light uppercase tracking-[0.05em] sm:text-2xl">{nombre}</h1>
          {detalle && <p className="text-sm text-muted-foreground">{detalle}</p>}
          <p className="mt-1 text-sm">{verificado ? <span className="text-positivo"><ShieldCheck className="mr-1 inline size-4" />Verificado</span> : <span className="text-aviso">Pendiente de verificar</span>}</p>
        </div>
      </div>
      <p className="flex items-start gap-2.5 rounded-xl bg-azul-noche/[0.06] px-4 py-3 text-sm">
        <Building2 className="mt-0.5 size-4 shrink-0 text-azul-noche" />
        <span>{propio
          ? "Lo ha creado tu hotel. Solo el responsable puede cambiarlo. Si no lo sirves, ocúltalo en «Mi carta»."
          : "Este producto lo gestiona la central: no se puede cambiar desde aquí. Si no lo sirves, ocúltalo en «Mi carta»."}</span>
      </p>
      <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
        <section className="rounded-2xl bg-card p-4 shadow-tarjeta sm:p-5">
          <h2 className="mb-3 text-[15px] font-semibold">Alérgenos</h2>
          <SelectorAlergenos valor={alergenos} soloLectura />
        </section>
        <div className="space-y-4">
          <section className="rounded-2xl bg-card p-4 shadow-tarjeta sm:p-5">
            <h2 className="mb-3 text-[15px] font-semibold">Valores nutricionales <span className="font-normal text-muted-foreground">{nutricionPor === "racion" ? "por ración" : NOMBRE_BASE[nutricionPor]}</span></h2>
            {nutricion && Object.keys(nutricion).length ? (
              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {NUTRIENTES.map((n) => (
                  <div key={n} className="rounded-xl bg-muted px-3 py-2">
                    <dt className="text-[11px] text-muted-foreground">{NOMBRE_NUTRIENTE[n]}</dt>
                    <dd className="text-base font-medium tabular-nums">{num(nutricion[n], n === "kcal" ? 0 : 1)}</dd>
                  </div>
                ))}
              </dl>
            ) : <p className="text-sm text-muted-foreground">No disponible.</p>}
          </section>
          {receta && receta.length > 0 && (
            <section className="rounded-2xl bg-card p-4 shadow-tarjeta sm:p-5">
              <h2 className="mb-2 text-[15px] font-semibold">Receta por ración</h2>
              <ul className="divide-y text-sm">{receta.map((r) => <li key={r.nombre} className="flex justify-between gap-3 py-1.5"><span>{r.nombre}</span><span className="tabular-nums text-muted-foreground">{r.cantidad}</span></li>)}</ul>
            </section>
          )}
          {ingredientes && (
            <section className="rounded-2xl bg-card p-4 shadow-tarjeta sm:p-5">
              <h2 className="mb-2 text-[15px] font-semibold">Ingredientes</h2>
              <p className="text-sm text-muted-foreground">{ingredientes}</p>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
