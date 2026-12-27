// Ficha de un ingrediente del catálogo central (o «nuevo»).
import { Fragment } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, articulos, categorias } from "@/db";
import { exigirAdmin } from "@/lib/sesion";
import { usosArticulo } from "@/app/acciones/articulos";
import { Cabecera, Tarjeta } from "@/components/cabecera";
import { FormularioArticulo } from "@/components/formulario-articulo";
import { ARTICULO_VACIO } from "@/lib/vacios";
import { fechaHora } from "@/lib/formato";

export default async function FichaArticulo({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hotel?: string }> }) {
  const u = await exigirAdmin();
  const { id } = await params;
  // «Nuevo» desde la ficha de un hotel: se crea como propio de ese hotel
  const hotelId = Number((await searchParams).hotel) || null;
  const cats = (await db.select().from(categorias).orderBy(asc(categorias.orden))).map((c) => ({ id: c.id, nombre: c.nombres.es ?? c.clave, icono: c.icono }));

  if (id === "nuevo") {
    return (
      <>
        <Cabecera titulo={hotelId ? "Nuevo ingrediente propio del hotel" : "Nuevo ingrediente"} />
        <FormularioArticulo id={null} hotelId={hotelId} inicial={ARTICULO_VACIO} categorias={cats} puedeVerificar={u.puedeVerificar} volver="/admin/articulos" />
      </>
    );
  }

  const n = Number(id);
  if (!Number.isInteger(n)) notFound();
  const [a] = await db.select().from(articulos).where(eq(articulos.id, n)).limit(1);
  if (!a) notFound();
  const usos = await usosArticulo(n);
  const { id: _id, creado: _c, actualizado, hotelId: _h, verificadoPor, verificadoEn, extra, ...datos } = a;

  return (
    <>
      <Cabecera titulo={a.nombre} subtitulo={<>Última modificación: {fechaHora(actualizado)}{verificadoEn ? ` · verificado el ${fechaHora(verificadoEn)}` : ""}</>} />
      {(extra.aviso || extra.aviso_nutricion) && (
        <p role="alert" className="mb-4 rounded-lg border border-aviso/30 bg-aviso-suave px-4 py-3 text-sm">
          ⚠️ {[extra.aviso, extra.aviso_nutricion].filter(Boolean).join(" ")}
        </p>
      )}
      <FormularioArticulo
        id={n} inicial={{ ...datos, nombres: datos.nombres as Record<string, string>, descripciones: datos.descripciones as Record<string, string> }}
        categorias={cats} puedeVerificar={u.puedeVerificar} verificadoPor={verificadoPor} volver="/admin/articulos"
        usos={
          <Tarjeta titulo="Dónde se usa">
            {!usos.enMenus.length && !usos.enPlatos.length && <p className="text-sm text-muted-foreground">En ningún menú ni plato todavía.</p>}
            <ul className="space-y-1 text-sm">
              {usos.enMenus.map((m, i) => <li key={`m${i}`}>Menú <Link className="underline" href={`/admin/menus/${m.menuId}`}>{m.nombre}</Link></li>)}
              {usos.enPlatos.map((p) => <li key={`p${p.id}`}>Plato <Link className="underline" href={`/admin/platos/${p.id}`}>{p.nombre}</Link> ({p.cantidad} {p.unidad})</li>)}
            </ul>
            {Object.keys(extra).length > 0 && (
              <div className="mt-4 border-t pt-3">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Otros datos importados</p>
                <dl className="grid grid-cols-[auto_1fr] gap-x-3 text-xs">{Object.entries(extra).map(([k, v]) => <Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></Fragment>)}</dl>
              </div>
            )}
          </Tarjeta>
        }
      />
    </>
  );
}
