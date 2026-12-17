// Lista de hoteles.
import Link from "next/link";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Cabecera } from "@/components/cabecera";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fecha } from "@/lib/formato";

export default async function PaginaHoteles() {
  const filas = (await db.execute(sql`
    select h.id, h.nombre, h.slug, h.ciudad, h.activo, h.actualizado,
      coalesce((select string_agg(m.nombre, ', ' order by hm.orden) from hotel_menus hm join menus m on m.id = hm.menu_id where hm.hotel_id = h.id), '') as menus,
      (select count(*) from usuarios u where u.hotel_id = h.id and u.activo)::int as usuarios
    from hoteles h order by h.nombre`)).rows as { id: number; nombre: string; slug: string; ciudad: string | null; activo: boolean; actualizado: string; menus: string; usuarios: number }[];
  return (
    <>
      <Cabecera titulo="Hoteles" subtitulo={`${filas.length} hoteles. Cada uno tiene su carta y su QR.`}>
        <Button asChild><Link href="/admin/hoteles/nuevo">Nuevo hotel</Link></Button>
      </Cabecera>
      <div className="overflow-hidden rounded-xl bg-card shadow-tarjeta">
        <Table>
          <TableHeader><TableRow><TableHead className="w-16">QR</TableHead><TableHead>Hotel</TableHead><TableHead>Menús</TableHead><TableHead className="text-right">Usuarios</TableHead><TableHead className="hidden text-right md:table-cell">Actualizado</TableHead></TableRow></TableHeader>
          <TableBody>
            {filas.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">No hay hoteles.</TableCell></TableRow>}
            {filas.map((h) => (
              <TableRow key={h.id} className={h.activo ? "" : "opacity-50"}>
                { }
                <TableCell><img src={`/api/qr/${h.slug}`} alt="" className="size-11 rounded border bg-white" loading="lazy" /></TableCell>
                <TableCell><Link href={`/admin/hoteles/${h.id}`} className="font-medium hover:underline">{h.nombre}</Link><span className="block text-xs text-muted-foreground">{h.ciudad ? `${h.ciudad} · ` : ""}<a className="underline" href={`/h/${h.slug}`} target="_blank">/h/{h.slug}</a></span></TableCell>
                <TableCell className="text-sm">{h.menus || <span className="text-muted-foreground">Sin menús</span>}</TableCell>
                <TableCell className="text-right tabular-nums">{h.usuarios}</TableCell>
                <TableCell className="hidden text-right text-sm text-muted-foreground md:table-cell">{fecha(h.actualizado)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
