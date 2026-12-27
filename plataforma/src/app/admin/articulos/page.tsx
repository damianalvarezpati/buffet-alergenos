// Lista de ingredientes (artículos comprados) del catálogo central, con buscador y filtros.
import Link from "next/link";
import { and, asc, count, eq, ilike, isNull, or, sql, type SQL } from "drizzle-orm";
import { AlertTriangle, CheckCircle2, CircleDashed } from "lucide-react";
import { db, articulos, menus } from "@/db";
import { Cabecera } from "@/components/cabecera";
import { CirculosAlergenos } from "@/components/alergenos";
import { Filtros } from "@/components/filtros";
import { Paginacion } from "@/components/paginacion";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ALERGENOS, NOMBRE_ALERGENO } from "@/lib/constantes";

const POR_PAGINA = 50;

export default async function PaginaArticulos({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const pagina = Math.max(1, Number(p.pagina) || 1);
  const filtros: (SQL | undefined)[] = [isNull(articulos.hotelId), p.inactivos === "si" ? undefined : eq(articulos.activo, true)];
  if (p.q?.trim()) {
    const q = `%${p.q.trim()}%`;
    filtros.push(or(ilike(articulos.nombre, q), ilike(articulos.marca, q), ilike(articulos.proveedor, q), ilike(articulos.ean, q), ilike(articulos.codigo, q)));
  }
  if (p.verificado === "si") filtros.push(eq(articulos.verificado, true));
  if (p.verificado === "no") filtros.push(eq(articulos.verificado, false));
  if (p.contiene && (ALERGENOS as readonly string[]).includes(p.contiene)) filtros.push(sql`${articulos.alergenos} ->> ${p.contiene} is not null`);
  if (p.sin && (ALERGENOS as readonly string[]).includes(p.sin)) filtros.push(sql`${articulos.alergenos} ->> ${p.sin} is null`);
  if (p.menu) filtros.push(sql`exists (select 1 from menu_items mi where mi.articulo_id = "articulos"."id" and mi.menu_id = ${Number(p.menu)})`);
  if (p.plato) filtros.push(sql`exists (select 1 from plato_ingredientes pi where pi.articulo_id = "articulos"."id" and pi.plato_id = ${Number(p.plato)})`);
  if (p.proveedor) filtros.push(eq(articulos.proveedor, p.proveedor));
  if (p.familia) filtros.push(sql`${articulos.extra} ->> 'familia' = ${p.familia}`);
  if (p.aviso === "si") filtros.push(sql`${articulos.extra} ? 'aviso'`);
  const donde = and(...filtros);

  const [{ total }] = await db.select({ total: count() }).from(articulos).where(donde);
  const filas = await db.select({
    a: articulos,
    enMenus: sql<number>`(select count(*) from menu_items mi where mi.articulo_id = "articulos"."id")::int`,
    enPlatos: sql<number>`(select count(*) from plato_ingredientes pi where pi.articulo_id = "articulos"."id")::int`,
  }).from(articulos).where(donde).orderBy(asc(articulos.nombre)).limit(POR_PAGINA).offset((pagina - 1) * POR_PAGINA);

  const listaMenus = await db.select({ id: menus.id, nombre: menus.nombre }).from(menus).where(isNull(menus.hotelId)).orderBy(menus.nombre);
  // Familias que vienen de las importaciones de proveedores (p. ej. Transgourmet)
  const familias = (await db.selectDistinct({ f: sql<string>`${articulos.extra} ->> 'familia'` }).from(articulos)
    .where(and(isNull(articulos.hotelId), sql`${articulos.extra} ? 'familia'`))).map((x) => x.f).sort((a, b) => a.localeCompare(b, "es"));
  const proveedores = (await db.selectDistinct({ p: articulos.proveedor }).from(articulos).where(isNull(articulos.hotelId)).orderBy(articulos.proveedor)).map((x) => x.p).filter(Boolean) as string[];

  return (
    <>
      <Cabecera titulo="Ingredientes" subtitulo={`${total.toLocaleString("es-ES")} artículos en el catálogo central`}>
        <Button asChild variant="outline"><Link href="/admin/importar">Importar Excel</Link></Button>
        <Button asChild><Link href="/admin/articulos/nuevo">Nuevo ingrediente</Link></Button>
      </Cabecera>

      <Filtros
        buscar="Buscar por nombre, marca, proveedor, EAN o código…"
        campos={[
          { nombre: "menu", etiqueta: "En el menú", opciones: listaMenus.map((m) => ({ valor: String(m.id), texto: m.nombre })) },
          { nombre: "contiene", etiqueta: "Contiene", opciones: ALERGENOS.map((a) => ({ valor: a, texto: NOMBRE_ALERGENO[a] })) },
          { nombre: "sin", etiqueta: "Sin", opciones: ALERGENOS.map((a) => ({ valor: a, texto: NOMBRE_ALERGENO[a] })) },
          { nombre: "verificado", etiqueta: "Verificación", opciones: [{ valor: "si", texto: "Verificados" }, { valor: "no", texto: "Sin verificar" }] },
          ...(familias.length ? [{ nombre: "familia", etiqueta: "Familia", opciones: familias.map((x) => ({ valor: x, texto: x })) }] : []),
          { nombre: "aviso", etiqueta: "Avisos", opciones: [{ valor: "si", texto: "Con aviso (faltan datos)" }] },
          ...(proveedores.length ? [{ nombre: "proveedor", etiqueta: "Proveedor", opciones: proveedores.map((x) => ({ valor: x, texto: x })) }] : []),
        ]}
      />

      <div className="overflow-hidden rounded-xl bg-card shadow-tarjeta">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-14" />
              <TableHead>Ingrediente</TableHead>
              <TableHead className="hidden md:table-cell">Proveedor</TableHead>
              <TableHead>Alérgenos</TableHead>
              <TableHead className="hidden sm:table-cell">Se usa en</TableHead>
              <TableHead className="w-10" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {filas.length === 0 && (
              <TableRow><TableCell colSpan={6} className="py-10 text-center text-muted-foreground">No hay ingredientes con estos filtros.</TableCell></TableRow>
            )}
            {filas.map(({ a, enMenus, enPlatos }) => (
              <TableRow key={a.id} className={a.activo ? "" : "opacity-50"}>
                <TableCell>
                  <span className="block size-10 overflow-hidden rounded-md bg-muted">
                    { }
                    {a.fotoUrl && <img src={a.fotoUrl} alt="" className="size-full object-cover" loading="lazy" />}
                  </span>
                </TableCell>
                <TableCell>
                  <Link href={`/admin/articulos/${a.id}`} className="font-medium hover:underline">{a.nombre}</Link>
                  {a.extra.aviso && <AlertTriangle className="ml-1.5 inline size-3.5 text-aviso" aria-label={a.extra.aviso} />}
                  <span className="block text-xs text-muted-foreground">
                    {[a.extra.familia, a.marca, a.gramaje ? `${a.gramaje} ${a.unidad}` : null, a.codigo, a.ean].filter(Boolean).join(" · ") || "—"}
                  </span>
                </TableCell>
                <TableCell className="hidden text-sm md:table-cell">{a.proveedor ?? "—"}</TableCell>
                <TableCell><CirculosAlergenos alergenos={a.alergenos} /></TableCell>
                <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">
                  {enMenus || enPlatos ? [enMenus && `${enMenus} menú${enMenus > 1 ? "s" : ""}`, enPlatos && `${enPlatos} plato${enPlatos > 1 ? "s" : ""}`].filter(Boolean).join(" · ") : "Sin usar"}
                </TableCell>
                <TableCell>
                  {a.verificado
                    ? <CheckCircle2 className="size-4 text-positivo" aria-label="Verificado" />
                    : <CircleDashed className="size-4 text-aviso" aria-label="Sin verificar" />}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Paginacion pagina={pagina} total={total} porPagina={POR_PAGINA} />
    </>
  );
}
