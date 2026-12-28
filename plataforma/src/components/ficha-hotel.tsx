// Ficha de un hotel en el panel central (solo administrador).
import Link from "next/link";
import { asc, eq, sql } from "drizzle-orm";
import { db, articulos, cartas, categorias, hotelMenus, hoteles, menus, platos, usuarios } from "@/db";
import { lineasCarta } from "@/lib/carta";
import { usuarioActual } from "@/lib/sesion";
import { Tarjeta } from "./cabecera";
import { DatosHotelFormulario, MenusDelHotel, UsuariosDelHotel } from "./panel-hotel";
import { MiCarta } from "./carta-hotel";
import { BotonPasarCentral, GestorCartas } from "./admin-hotel";
import { CirculosAlergenos } from "./alergenos";
import { fechaHora } from "@/lib/formato";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";

export async function FichaHotel({ hotelId }: { hotelId: number }) {
  const yo = await usuarioActual();
  const [h] = await db.select().from(hoteles).where(eq(hoteles.id, hotelId)).limit(1);
  if (!h) return <p>Este hotel no existe.</p>;
  const lineas = await lineasCarta(hotelId);
  const cats = new Map((await db.select().from(categorias)).map((c) => [c.id, c.nombres.es ?? c.clave]));
  const todos = (await db.execute(sql`select m.id, m.nombre, (select count(*) from menu_items mi where mi.menu_id = m.id)::int as productos from menus m where m.hotel_id is null order by m.nombre`)).rows as { id: number; nombre: string; productos: number }[];
  const asignados = (await db.select({ m: hotelMenus.menuId }).from(hotelMenus).where(eq(hotelMenus.hotelId, hotelId)).orderBy(asc(hotelMenus.orden))).map((x) => x.m);
  const propiosMenus = await db.select({ id: menus.id, nombre: menus.nombre }).from(menus).where(eq(menus.hotelId, hotelId)).orderBy(menus.id);
  const gente = await db.select().from(usuarios).where(eq(usuarios.hotelId, hotelId)).orderBy(usuarios.nombre);
  const propiosA = await db.select().from(articulos).where(eq(articulos.hotelId, hotelId)).orderBy(articulos.nombre);
  const propiosP = await db.select().from(platos).where(eq(platos.hotelId, hotelId)).orderBy(platos.nombre);
  const extra = await db.select().from(cartas).where(eq(cartas.hotelId, hotelId)).orderBy(cartas.id);
  const menusDelHotel = [...asignados.map((id) => ({ id, nombre: todos.find((m) => m.id === id)?.nombre ?? "—" })), ...propiosMenus];
  const vistos = new Set<string>();

  const activas = gente.filter((g) => g.activo).length;
  const creados = propiosA.length + propiosP.length;
  // Ficha con pestañas: en el móvil, cada parte del hotel en su sitio y sin scroll infinito
  const pestana = "h-9 flex-none rounded-full !bg-muted px-3.5 text-sm after:hidden data-active:!bg-primary data-active:!text-primary-foreground";
  return (
    <Tabs defaultValue="carta" className="gap-3">
      <TabsList variant="line" className="-mx-1 h-auto w-auto max-w-full justify-start overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        <TabsTrigger value="carta" className={pestana}>Carta</TabsTrigger>
        <TabsTrigger value="creado" className={pestana}>Creado por el hotel{creados ? ` · ${creados}` : ""}</TabsTrigger>
        <TabsTrigger value="qr" className={pestana}>QR y cartas</TabsTrigger>
        <TabsTrigger value="menus" className={pestana}>Menús · {asignados.length}</TabsTrigger>
        <TabsTrigger value="personas" className={pestana}>Personas · {activas}/{h.maxUsuarios}</TabsTrigger>
        <TabsTrigger value="datos" className={pestana}>Datos</TabsTrigger>
      </TabsList>
      <TabsContent value="carta" className="mt-1">
        <Tarjeta titulo="Su carta" descripcion="Lo que ven sus clientes. Lo que ocultes aquí solo se oculta en este hotel.">
          <MiCarta hotelId={hotelId} puedeOcultar lineas={lineas.filter((l) => { const k = `${l.tipo}-${l.refId}`; if (vistos.has(k)) return false; vistos.add(k); return true; }).map((l) => ({
            itemId: l.itemId, nombre: l.nombres.es || "—", alergenos: l.alergenos, fotoUrl: l.fotoUrl, propio: l.propio, oculto: l.oculto, verificado: l.verificado,
            detalle: [(l.categoriaId && cats.get(l.categoriaId)) || "Sin familia", l.racionTexto].filter(Boolean).join(" · "),
            ruta: l.propio ? `/admin/${l.tipo === "articulo" ? "articulos" : "platos"}/${l.refId}` : `/admin/${l.tipo === "articulo" ? "articulos" : "platos"}/${l.refId}`,
          }))} />
        </Tarjeta>
      </TabsContent>
      <TabsContent value="creado" className="mt-1">
        <Tarjeta titulo="Lo que ha creado el hotel" descripcion="Solo lo ve este hotel. Si te sirve para otros, pásalo a la central y ponlo en sus menús.">
          {!propiosA.length && !propiosP.length ? <p className="text-sm text-muted-foreground">Todavía no ha creado nada.</p> : (
            <ul className="divide-y">
              {[...propiosA.map((a) => ({ tipo: "articulo" as const, id: a.id, nombre: a.nombres.es || a.nombre, foto: a.fotoUrl, alergenos: a.alergenos, sub: `Producto · ${a.verificado ? "verificado" : "sin verificar"}` })),
                ...propiosP.map((p) => ({ tipo: "plato" as const, id: p.id, nombre: p.nombres.es || p.nombre, foto: p.fotoUrl, alergenos: {}, sub: "Plato" }))].map((x) => (
                <li key={`${x.tipo}${x.id}`} className="flex flex-wrap items-center gap-3 py-2.5">
                  <span className="size-10 shrink-0 overflow-hidden rounded-lg bg-muted">{x.foto && <img src={x.foto} alt="" className="size-full object-cover" />}</span>
                  <span className="min-w-40 flex-1">
                    <Link href={`/admin/${x.tipo === "articulo" ? "articulos" : "platos"}/${x.id}`} className="text-sm font-medium hover:underline">{x.nombre}</Link>
                    <span className="block text-xs text-muted-foreground">{x.sub}</span>
                  </span>
                  <CirculosAlergenos alergenos={x.alergenos} tam={16} vacio="" />
                  <BotonPasarCentral tipo={x.tipo} id={x.id} nombre={x.nombre} />
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </TabsContent>
      <TabsContent value="qr" className="mt-1">
        <Tarjeta titulo="Cartas y QR" descripcion={<>Un hotel puede tener varias cartas, cada una con su QR y sus menús. Tarjeta para imprimir: «Ver como el hotel» → QR.</>}>
          <GestorCartas hotelId={hotelId} slugPrincipal={h.slug} menus={menusDelHotel} cartas={extra.map((c) => ({ id: c.id, nombre: c.nombre, slug: c.slug, menuIds: c.menuIds, activo: c.activo }))} />
          <p className="mt-3 text-xs text-muted-foreground">Actualizado: {fechaHora(h.actualizado)}</p>
        </Tarjeta>
      </TabsContent>
      <TabsContent value="menus" className="mt-1">
        <Tarjeta titulo="Menús asignados" descripcion="Salen en este orden. Un cambio en un menú llega a todos sus hoteles.">
          <MenusDelHotel hotelId={hotelId} todos={todos} asignados={asignados} />
        </Tarjeta>
      </TabsContent>
      <TabsContent value="personas" className="mt-1">
        <Tarjeta titulo="Personas con acceso">
          <UsuariosDelHotel hotelId={hotelId} esAdmin yo={yo?.id ?? 0} tope={h.maxUsuarios} usuarios={gente.map((u) => ({
            id: u.id, nombre: u.nombre, email: u.email, perfil: u.perfil, puedeInvitar: u.puedeInvitar, activo: u.activo,
            ultimoAcceso: u.ultimoAcceso ? fechaHora(u.ultimoAcceso) : null,
          }))} />
        </Tarjeta>
      </TabsContent>
      <TabsContent value="datos" className="mt-1">
        <Tarjeta titulo="Datos del hotel">
          <DatosHotelFormulario id={hotelId} esAdmin inicial={{
            nombre: h.nombre, slug: h.slug, ciudad: h.ciudad, logoUrl: h.logoUrl, activo: h.activo, notas: h.notas,
            textos: { titulo: (h.textos.titulo ?? {}) as Record<string, string>, subtitulo: (h.textos.subtitulo ?? {}) as Record<string, string> },
          }} />
        </Tarjeta>
      </TabsContent>
    </Tabs>
  );
}
