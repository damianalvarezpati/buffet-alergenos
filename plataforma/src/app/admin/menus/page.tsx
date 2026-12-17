// Lista de menús (paquetes) del catálogo central.
import Link from "next/link";
import { and, desc, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { db, menus } from "@/db";
import { Cabecera } from "@/components/cabecera";
import { Filtros } from "@/components/filtros";
import { BotonNuevoMenu } from "@/components/acciones-menu";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fecha } from "@/lib/formato";

export default async function PaginaMenus({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const f: (SQL | undefined)[] = [isNull(menus.hotelId)];
  if (p.q?.trim()) {
    const q = `%${p.q.trim()}%`;
    // Busca por el nombre del menú o por lo que contiene
    f.push(or(ilike(menus.nombre, q), sql`exists (select 1 from menu_items mi left join articulos a on a.id = mi.articulo_id left join platos pl on pl.id = mi.plato_id
      where mi.menu_id = "menus"."id" and (a.nombre ilike ${q} or pl.nombre ilike ${q} or mi.nombres->>'es' ilike ${q}))`));
  }
  if (p.hotel) f.push(sql`exists (select 1 from hotel_menus hm where hm.menu_id = "menus"."id" and hm.hotel_id = ${Number(p.hotel)})`);
  const filas = await db.select({
    m: menus,
    productos: sql<number>`(select count(*) from menu_items mi where mi.menu_id = "menus"."id")::int`,
    platos: sql<number>`(select count(*) from menu_items mi where mi.menu_id = "menus"."id" and mi.plato_id is not null)::int`,
    hoteles: sql<string[]>`coalesce((select array_agg(h.nombre order by h.nombre) from hotel_menus hm join hoteles h on h.id = hm.hotel_id where hm.menu_id = "menus"."id"), '{}')`,
  }).from(menus).where(and(...f)).orderBy(desc(menus.actualizado));
  const hoteles = (await db.execute(sql`select id, nombre from hoteles order by nombre`)).rows as { id: number; nombre: string }[];

  return (
    <>
      <Cabecera titulo="Menús" subtitulo="Paquetes de ingredientes y platos que se asignan a los hoteles."><BotonNuevoMenu /></Cabecera>
      <Filtros buscar="Buscar menú, o un producto que contenga…" campos={[{ nombre: "hotel", etiqueta: "Hotel", opciones: hoteles.map((h) => ({ valor: String(h.id), texto: h.nombre })) }]} />
      <div className="overflow-hidden rounded-xl bg-card shadow-tarjeta">
        <Table>
          <TableHeader><TableRow><TableHead>Menú</TableHead><TableHead className="text-right">Productos</TableHead><TableHead>Hoteles</TableHead><TableHead className="hidden text-right sm:table-cell">Modificado</TableHead></TableRow></TableHeader>
          <TableBody>
            {filas.length === 0 && <TableRow><TableCell colSpan={4} className="py-10 text-center text-muted-foreground">No hay menús con este filtro.</TableCell></TableRow>}
            {filas.map(({ m, productos, platos, hoteles }) => (
              <TableRow key={m.id}>
                <TableCell><Link href={`/admin/menus/${m.id}`} className="font-medium hover:underline">{m.nombre}</Link>{m.descripcion && <span className="block text-xs text-muted-foreground">{m.descripcion}</span>}</TableCell>
                <TableCell className="text-right tabular-nums">{productos}{platos ? <span className="block text-xs text-muted-foreground">{platos} platos</span> : null}</TableCell>
                <TableCell className="text-sm">{hoteles.length ? hoteles.join(", ") : <span className="text-muted-foreground">Ninguno</span>}</TableCell>
                <TableCell className="hidden text-right text-sm text-muted-foreground sm:table-cell">{fecha(m.actualizado)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
