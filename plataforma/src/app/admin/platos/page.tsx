// Lista de platos (recetas) del catálogo central.
import Link from "next/link";
import { and, asc, ilike, isNull, sql, type SQL } from "drizzle-orm";
import { db, articulos, menus, platos } from "@/db";
import { Cabecera } from "@/components/cabecera";
import { CirculosAlergenos } from "@/components/alergenos";
import { Filtros } from "@/components/filtros";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { calcularPlatos } from "@/lib/carta";
import { num } from "@/lib/formato";

export default async function PaginaPlatos({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const f: (SQL | undefined)[] = [isNull(platos.hotelId)];
  if (p.q?.trim()) f.push(ilike(platos.nombre, `%${p.q.trim()}%`));
  if (p.ingrediente) f.push(sql`exists (select 1 from plato_ingredientes pi where pi.plato_id = "platos"."id" and pi.articulo_id = ${Number(p.ingrediente)})`);
  if (p.menu) f.push(sql`exists (select 1 from menu_items mi where mi.plato_id = "platos"."id" and mi.menu_id = ${Number(p.menu)})`);
  const filas = await db.select({
    p: platos,
    ingredientes: sql<number>`(select count(*) from plato_ingredientes pi where pi.plato_id = "platos"."id")::int`,
    enMenus: sql<number>`(select count(*) from menu_items mi where mi.plato_id = "platos"."id")::int`,
  }).from(platos).where(and(...f)).orderBy(asc(platos.nombre));
  const calc = await calcularPlatos(filas.map((x) => x.p.id));

  // Para el filtro «lleva el ingrediente»: solo los que se usan en algún plato
  const ingredientes = (await db.execute(sql`select distinct a.id, a.nombre from articulos a join plato_ingredientes pi on pi.articulo_id = a.id order by a.nombre`)).rows as { id: number; nombre: string }[];
  const listaMenus = await db.select({ id: menus.id, nombre: menus.nombre }).from(menus).where(isNull(menus.hotelId)).orderBy(menus.nombre);
  void articulos;

  return (
    <>
      <Cabecera titulo="Platos" subtitulo="Recetas hechas con ingredientes del catálogo. Sus alérgenos se calculan solos.">
        <Button asChild><Link href="/admin/platos/nuevo">Nuevo plato</Link></Button>
      </Cabecera>
      <Filtros buscar="Buscar plato…" campos={[
        { nombre: "ingrediente", etiqueta: "Lleva", opciones: ingredientes.map((i) => ({ valor: String(i.id), texto: i.nombre })) },
        { nombre: "menu", etiqueta: "En el menú", opciones: listaMenus.map((m) => ({ valor: String(m.id), texto: m.nombre })) },
      ]} />
      <div className="overflow-hidden rounded-xl bg-card shadow-tarjeta">
        <Table>
          <TableHeader><TableRow><TableHead className="w-14" /><TableHead>Plato</TableHead><TableHead>Alérgenos</TableHead><TableHead className="text-right">Kcal/ración</TableHead><TableHead className="hidden text-right sm:table-cell">Menús</TableHead></TableRow></TableHeader>
          <TableBody>
            {filas.length === 0 && <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">No hay platos todavía. Crea uno con «Nuevo plato».</TableCell></TableRow>}
            {filas.map(({ p, ingredientes: n, enMenus }) => {
              const c = calc.get(p.id);
              return (
                <TableRow key={p.id} className={p.activo ? "" : "opacity-50"}>
                  <TableCell><span className="block size-10 overflow-hidden rounded-md bg-muted">{ }{p.fotoUrl && <img src={p.fotoUrl} alt="" className="size-full object-cover" />}</span></TableCell>
                  <TableCell><Link href={`/admin/platos/${p.id}`} className="font-medium hover:underline">{p.nombre}</Link><span className="block text-xs text-muted-foreground">{n} ingrediente{n === 1 ? "" : "s"}{c && !c.verificado && n > 0 ? " · con ingredientes sin verificar" : ""}</span></TableCell>
                  <TableCell>{c && <CirculosAlergenos alergenos={c.alergenos} />}</TableCell>
                  <TableCell className="text-right tabular-nums">{c?.nutricion ? num(c.nutricion.kcal, 0) : "—"}</TableCell>
                  <TableCell className="hidden text-right tabular-nums sm:table-cell">{enMenus}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
