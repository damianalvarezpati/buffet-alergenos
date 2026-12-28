// Editor de un plato del catálogo central (o «nuevo»).
import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, categorias, hoteles, menuItems, menus, permisosEdicion, platoIngredientes, platos } from "@/db";
import { BotonPasarCentral, PermisosEdicion } from "@/components/admin-hotel";
import { exigirAdmin } from "@/lib/sesion";
import { articulosParaPlato } from "@/app/acciones/platos";
import { Cabecera, Tarjeta } from "@/components/cabecera";
import { FormularioPlato } from "@/components/formulario-plato";

export default async function EditorPlato({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hotel?: string }> }) {
  await exigirAdmin();
  const { id } = await params;
  // «Nuevo» desde la ficha de un hotel: se crea como propio de ese hotel
  const hotelId = Number((await searchParams).hotel) || null;
  const cats = (await db.select().from(categorias).orderBy(asc(categorias.orden))).map((c) => ({ id: c.id, nombre: c.nombres.es ?? c.clave, icono: c.icono }));
  if (id === "nuevo") {
    return (<><Cabecera titulo={hotelId ? "Nuevo plato propio del hotel" : "Nuevo plato"} />
      <FormularioPlato id={null} hotelId={hotelId} inicial={{ nombre: "", nombres: {}, descripciones: {}, fotoUrl: null, categoriaId: null, notas: null, activo: true }} lineasIniciales={[]} categorias={cats} volver="/admin/platos" /></>);
  }
  const n = Number(id);
  if (!Number.isInteger(n)) notFound();
  const [p] = await db.select().from(platos).where(eq(platos.id, n)).limit(1);
  if (!p) notFound();
  const ings = await db.select().from(platoIngredientes).where(eq(platoIngredientes.platoId, n)).orderBy(asc(platoIngredientes.orden));
  const arts = await articulosParaPlato(ings.map((i) => i.articuloId));
  const listaHoteles = await db.select({ id: hoteles.id, nombre: hoteles.nombre }).from(hoteles).orderBy(hoteles.nombre);
  const conPermiso = (await db.select({ h: permisosEdicion.hotelId }).from(permisosEdicion).where(and(eq(permisosEdicion.tipo, "plato"), eq(permisosEdicion.elementoId, n)))).map((x) => x.h);
  const nombreHotel = (id: number | null) => listaHoteles.find((h) => h.id === id)?.nombre;
  const lineas = ings.map((i) => ({ articulo: arts.find((a) => a.id === i.articuloId)!, cantidad: i.cantidad, unidad: i.unidad })).filter((l) => l.articulo);
  const enMenus = await db.selectDistinct({ id: menus.id, nombre: menus.nombre }).from(menuItems).innerJoin(menus, eq(menus.id, menuItems.menuId)).where(eq(menuItems.platoId, n));
  return (
    <>
      <Cabecera titulo={p.nombre} subtitulo={p.hotelId ? `Propio de ${nombreHotel(p.hotelId)}` : p.origenHotelId ? `Creado por ${nombreHotel(p.origenHotelId)}` : undefined}>
        {p.hotelId && <BotonPasarCentral tipo="plato" id={n} nombre={p.nombre} />}
      </Cabecera>
      <FormularioPlato
        id={n} lineasIniciales={lineas} categorias={cats} volver="/admin/platos"
        inicial={{ nombre: p.nombre, nombres: p.nombres as Record<string, string>, descripciones: p.descripciones as Record<string, string>, fotoUrl: p.fotoUrl, categoriaId: p.categoriaId, notas: p.notas, activo: p.activo }}
        usos={<>{p.hotelId === null && <Tarjeta titulo="Hoteles que pueden editarlo" descripcion="Por defecto, ninguno: los hoteles solo lo ven y lo ocultan."><PermisosEdicion tipo="plato" id={n} hoteles={listaHoteles} marcados={conPermiso} /></Tarjeta>}<Tarjeta titulo="En qué menús está">{enMenus.length ? <ul className="space-y-1 text-sm">{enMenus.map((m) => <li key={m.id}><Link className="underline" href={`/admin/menus/${m.id}`}>{m.nombre}</Link></li>)}</ul> : <p className="text-sm text-muted-foreground">En ninguno todavía.</p>}</Tarjeta></>}
      />
    </>
  );
}
