// Resumen general: todos los hoteles de un vistazo y lo que está pendiente.
import Link from "next/link";
import { desc, sql } from "drizzle-orm";
import { db, cambios } from "@/db";
import { Cabecera, Tarjeta } from "@/components/cabecera";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fechaHora } from "@/lib/formato";

export default async function Resumen() {
  const [totales] = (await db.execute(sql`
    select
      (select count(*) from articulos where hotel_id is null and activo)::int as articulos,
      (select count(*) from articulos where hotel_id is null and activo and not verificado)::int as sin_verificar,
      (select count(*) from platos where hotel_id is null and activo)::int as platos,
      (select count(*) from menus where hotel_id is null)::int as menus,
      (select count(*) from hoteles where activo)::int as hoteles`)).rows as { articulos: number; sin_verificar: number; platos: number; menus: number; hoteles: number }[];

  // Por hotel: menús asignados, líneas visibles en su carta y extras propios
  const hoteles = (await db.execute(sql`
    select h.id, h.nombre, h.slug, h.ciudad, h.activo,
      (select count(*) from hotel_menus hm where hm.hotel_id = h.id)::int as menus,
      (select count(*) from menu_items mi join hotel_menus hm on hm.menu_id = mi.menu_id
         where hm.hotel_id = h.id and mi.activo
           and not exists (select 1 from hotel_ocultos o where o.hotel_id = h.id and o.menu_item_id = mi.id))::int as lineas,
      (select count(*) from menu_items mi join menus m on m.id = mi.menu_id where m.hotel_id = h.id and mi.activo)::int as extras,
      (select count(*) from usuarios u where u.hotel_id = h.id and u.activo)::int as usuarios
    from hoteles h order by h.nombre`)).rows as { id: number; nombre: string; slug: string; ciudad: string | null; activo: boolean; menus: number; lineas: number; extras: number; usuarios: number }[];

  const recientes = await db.select().from(cambios).orderBy(desc(cambios.cuando)).limit(12);

  const cifras = [
    { n: totales.hoteles, t: "Hoteles", href: "/admin/hoteles" },
    { n: totales.articulos, t: "Ingredientes", href: "/admin/articulos" },
    { n: totales.platos, t: "Platos", href: "/admin/platos" },
    { n: totales.menus, t: "Menús", href: "/admin/menus" },
    { n: totales.sin_verificar, t: "Sin verificar", href: "/admin/articulos?verificado=no", aviso: totales.sin_verificar > 0 },
  ];

  return (
    <>
      <Cabecera titulo="Resumen" subtitulo="Todos los hoteles y su catálogo, en un vistazo.">
        <Button asChild variant="outline"><Link href="/admin/importar">Importar Excel</Link></Button>
        <Button asChild><Link href="/admin/hoteles/nuevo">Nuevo hotel</Link></Button>
      </Cabecera>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cifras.map((c) => (
          <Link key={c.t} href={c.href} className="rounded-xl bg-card p-4 shadow-tarjeta transition-shadow hover:shadow-md">
            <span className={`block text-3xl font-light tabular-nums ${c.aviso ? "text-aviso" : ""}`}>{c.n.toLocaleString("es-ES")}</span>
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-muted-foreground">{c.t}</span>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Tarjeta titulo="Hoteles" descripcion="Productos que ve el cliente al escanear el QR de cada hotel.">
          {hoteles.length === 0 ? (
            <p className="text-sm text-muted-foreground">Todavía no hay hoteles. <Link className="underline" href="/admin/hoteles/nuevo">Crea el primero</Link>.</p>
          ) : (
            <Table>
              <TableHeader><TableRow><TableHead>Hotel</TableHead><TableHead className="text-right">Menús</TableHead><TableHead className="text-right">En carta</TableHead><TableHead className="text-right">Extras</TableHead><TableHead className="text-right">Usuarios</TableHead></TableRow></TableHeader>
              <TableBody>
                {hoteles.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell>
                      <Link href={`/admin/hoteles/${h.id}`} className="font-medium hover:underline">{h.nombre}</Link>
                      <span className="block text-xs text-muted-foreground">{h.ciudad ? `${h.ciudad} · ` : ""}/h/{h.slug}{!h.activo && " · desactivado"}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{h.menus}</TableCell>
                    <TableCell className="text-right tabular-nums">{h.lineas + h.extras}</TableCell>
                    <TableCell className="text-right tabular-nums">{h.extras}</TableCell>
                    <TableCell className="text-right tabular-nums">{h.usuarios}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Tarjeta>

        <Tarjeta titulo="Últimos cambios" acciones={<Link href="/admin/historial" className="text-xs underline">Ver todo</Link>}>
          {recientes.length === 0 ? <p className="text-sm text-muted-foreground">Aún no hay cambios.</p> : (
            <ul className="space-y-2.5">
              {recientes.map((c) => (
                <li key={c.id} className="text-sm">
                  <span className="block">{c.resumen}</span>
                  <span className="text-xs text-muted-foreground">{c.usuarioNombre} · {fechaHora(c.cuando)}</span>
                </li>
              ))}
            </ul>
          )}
        </Tarjeta>
      </div>
    </>
  );
}
