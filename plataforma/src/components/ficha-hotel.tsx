// Ficha completa de un hotel (componente de servidor). La comparten el administrador y el propio hotel.
import Link from "next/link";
import { asc, eq, isNull, sql } from "drizzle-orm";
import { ExternalLink } from "lucide-react";
import { db, articulos, categorias, hotelMenus, hoteles, platos, usuarios } from "@/db";
import { lineasCarta } from "@/lib/carta";
import { menuExtras } from "@/app/acciones/hoteles";
import { Tarjeta } from "./cabecera";
import { CartaDelHotel, DatosHotelFormulario, MenusDelHotel, UsuariosDelHotel } from "./panel-hotel";
import { Button } from "@/components/ui/button";
import { fechaHora } from "@/lib/formato";

export async function FichaHotel({ hotelId, esAdmin, puedeGestionarUsuarios, rutaExtras, rutaArticulo, rutaPlato }: {
  hotelId: number; esAdmin: boolean; puedeGestionarUsuarios: boolean;
  rutaExtras: string; rutaArticulo: string; rutaPlato: string;
}) {
  const [h] = await db.select().from(hoteles).where(eq(hoteles.id, hotelId)).limit(1);
  if (!h) return <p>Este hotel no existe.</p>;
  const lineas = await lineasCarta(hotelId);
  const cats = new Map((await db.select().from(categorias)).map((c) => [c.id, `${c.icono} ${c.nombres.es ?? c.clave}`]));
  const todos = (await db.execute(sql`select m.id, m.nombre, (select count(*) from menu_items mi where mi.menu_id = m.id)::int as productos from menus m where m.hotel_id is null order by m.nombre`)).rows as { id: number; nombre: string; productos: number }[];
  const asignados = (await db.select({ m: hotelMenus.menuId }).from(hotelMenus).where(eq(hotelMenus.hotelId, hotelId)).orderBy(asc(hotelMenus.orden))).map((x) => x.m);
  const gente = await db.select().from(usuarios).where(eq(usuarios.hotelId, hotelId)).orderBy(usuarios.nombre);
  const propiosA = await db.select({ id: articulos.id, nombre: articulos.nombre }).from(articulos).where(eq(articulos.hotelId, hotelId)).orderBy(articulos.nombre);
  const propiosP = await db.select({ id: platos.id, nombre: platos.nombre }).from(platos).where(eq(platos.hotelId, hotelId)).orderBy(platos.nombre);
  const extrasId = await menuExtras(hotelId);
  void isNull;

  return (
    <div className="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
      <div className="space-y-5">
        <Tarjeta titulo="Carta del hotel" descripcion="Lo que ve el cliente. Puedes ocultar productos de los menús compartidos sin tocar los demás hoteles."
          acciones={<Button asChild size="sm" variant="outline"><Link href={rutaExtras}>Editar extras propios</Link></Button>}>
          <CartaDelHotel hotelId={hotelId} lineas={lineas.map((l) => ({
            itemId: l.itemId, menuNombre: l.menuNombre, propio: l.propio, oculto: l.oculto,
            nombre: l.nombres.es || "—", categoria: (l.categoriaId && cats.get(l.categoriaId)) || "Sin categoría",
            racion: l.racionTexto, alergenos: l.alergenos, verificado: l.verificado, fotoUrl: l.fotoUrl,
          }))} />
        </Tarjeta>
        <Tarjeta titulo="Datos del hotel">
          <DatosHotelFormulario id={hotelId} esAdmin={esAdmin} inicial={{
            nombre: h.nombre, slug: h.slug, ciudad: h.ciudad, logoUrl: h.logoUrl, activo: h.activo, notas: h.notas,
            textos: { titulo: (h.textos.titulo ?? {}) as Record<string, string>, subtitulo: (h.textos.subtitulo ?? {}) as Record<string, string> },
          }} />
        </Tarjeta>
      </div>
      <div className="space-y-5">
        <Tarjeta titulo="QR de la carta">
          <div className="flex flex-wrap items-center gap-4">
            { }
            <img src={`/api/qr/${h.slug}`} alt={`QR de ${h.nombre}`} className="size-36 rounded-md border bg-white" />
            <div className="space-y-2 text-sm">
              <a href={`/h/${h.slug}`} target="_blank" className="flex items-center gap-1 font-medium underline">Abrir la carta <ExternalLink className="size-3.5" /></a>
              <a href={`/api/qr/${h.slug}?formato=png`} download={`qr-${h.slug}.png`} className="block underline">Descargar PNG</a>
              <a href={`/api/qr/${h.slug}?formato=svg`} download={`qr-${h.slug}.svg`} className="block underline">Descargar SVG (imprenta)</a>
              <p className="text-xs text-muted-foreground">Actualizado: {fechaHora(h.actualizado)}</p>
            </div>
          </div>
        </Tarjeta>
        <Tarjeta titulo="Menús asignados" descripcion={esAdmin ? "Se muestran en este orden. Los cambios de un menú llegan a todos sus hoteles." : "Los asigna la central."}>
          {esAdmin ? <MenusDelHotel hotelId={hotelId} todos={todos} asignados={asignados} />
            : <ul className="space-y-1 text-sm">{asignados.map((id) => <li key={id}>{todos.find((m) => m.id === id)?.nombre}</li>)}</ul>}
        </Tarjeta>
        <Tarjeta titulo="Ingredientes y platos propios" acciones={<div className="flex gap-2"><Button asChild size="sm" variant="outline"><Link href={`${rutaArticulo}/nuevo?hotel=${hotelId}`}>+ Ingrediente</Link></Button><Button asChild size="sm" variant="outline"><Link href={`${rutaPlato}/nuevo?hotel=${hotelId}`}>+ Plato</Link></Button></div>}>
          {!propiosA.length && !propiosP.length && <p className="text-sm text-muted-foreground">Ninguno. Los productos propios solo los ve este hotel; para que salgan en la carta, añádelos a los extras.</p>}
          <ul className="space-y-1 text-sm">
            {propiosA.map((a) => <li key={`a${a.id}`}><Link className="underline" href={`${rutaArticulo}/${a.id}`}>{a.nombre}</Link></li>)}
            {propiosP.map((p) => <li key={`p${p.id}`}>Plato: <Link className="underline" href={`${rutaPlato}/${p.id}`}>{p.nombre}</Link></li>)}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">Menú de extras: <Link className="underline" href={rutaExtras}>editar</Link> (n.º {extrasId})</p>
        </Tarjeta>
        <Tarjeta titulo="Personas con acceso">
          <UsuariosDelHotel hotelId={hotelId} puedeGestionar={puedeGestionarUsuarios} usuarios={gente.map((u) => ({
            id: u.id, nombre: u.nombre, email: u.email, puedeVerificar: u.puedeVerificar, activo: u.activo,
            ultimoAcceso: u.ultimoAcceso ? fechaHora(u.ultimoAcceso) : null,
          }))} />
        </Tarjeta>
      </div>
    </div>
  );
}
