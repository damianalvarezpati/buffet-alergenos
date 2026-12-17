// Editor de un menú del catálogo central.
import { notFound } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { db, categorias, hotelMenus, hoteles, menus } from "@/db";
import { lineasParaEditor } from "@/app/acciones/menus-datos";
import { Cabecera, Tarjeta } from "@/components/cabecera";
import { EditorMenu } from "@/components/editor-menu";
import { AccionesMenu, AsignarHoteles } from "@/components/acciones-menu";
import { fechaHora } from "@/lib/formato";

export default async function PaginaMenu({ params }: { params: Promise<{ id: string }> }) {
  const n = Number((await params).id);
  if (!Number.isInteger(n)) notFound();
  const [m] = await db.select().from(menus).where(eq(menus.id, n)).limit(1);
  if (!m) notFound();
  const lineas = await lineasParaEditor(n);
  const cats = (await db.select().from(categorias).orderBy(asc(categorias.orden))).map((c) => ({ id: c.id, nombre: c.nombres.es ?? c.clave, icono: c.icono }));
  const todos = await db.select({ id: hoteles.id, nombre: hoteles.nombre }).from(hoteles).orderBy(hoteles.nombre);
  const asignados = (await db.select({ h: hotelMenus.hotelId }).from(hotelMenus).where(eq(hotelMenus.menuId, n))).map((x) => x.h);
  const [hotelPropio] = m.hotelId ? await db.select().from(hoteles).where(eq(hoteles.id, m.hotelId)) : [];

  return (
    <>
      <Cabecera titulo={m.nombre} subtitulo={hotelPropio ? `Extras propios de ${hotelPropio.nombre}` : `Modificado: ${fechaHora(m.actualizado)}`}>
        {!m.hotelId && <AccionesMenu id={n} />}
      </Cabecera>
      <div className="grid gap-5 2xl:grid-cols-[1fr_300px]">
        <EditorMenu menuId={n} nombre={m.nombre} descripcion={m.descripcion} lineas={lineas} categorias={cats} hotelId={m.hotelId} soloLineas={!!m.hotelId} />
        {!m.hotelId && (
          <div className="2xl:order-last">
            <Tarjeta titulo="Hoteles con este menú" descripcion="Al cambiar el menú, cambia en todos ellos a la vez.">
              <AsignarHoteles menuId={n} hoteles={todos} asignados={asignados} />
            </Tarjeta>
          </div>
        )}
      </div>
    </>
  );
}
