// Historial de cambios: quién tocó qué y cuándo (útil ante una inspección o una reclamación).
import { and, count, desc, eq, ilike, type SQL } from "drizzle-orm";
import { db, cambios, hoteles } from "@/db";
import { Cabecera } from "@/components/cabecera";
import { Filtros } from "@/components/filtros";
import { Paginacion } from "@/components/paginacion";
import { fechaHora } from "@/lib/formato";

const POR_PAGINA = 100;
const ENTIDADES = [
  { valor: "articulo", texto: "Ingredientes" }, { valor: "plato", texto: "Platos" }, { valor: "menu", texto: "Menús" },
  { valor: "hotel", texto: "Hoteles" }, { valor: "usuario", texto: "Usuarios" }, { valor: "categoria", texto: "Categorías" }, { valor: "importacion", texto: "Importaciones" },
];

export default async function PaginaHistorial({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const pagina = Math.max(1, Number(p.pagina) || 1);
  const f: (SQL | undefined)[] = [];
  if (p.q?.trim()) f.push(ilike(cambios.resumen, `%${p.q.trim()}%`));
  if (p.entidad) f.push(eq(cambios.entidad, p.entidad));
  if (p.hotel) f.push(eq(cambios.hotelId, Number(p.hotel)));
  const donde = and(...f);
  const [{ n }] = await db.select({ n: count() }).from(cambios).where(donde);
  const filas = await db.select({ c: cambios, hotel: hoteles.nombre }).from(cambios).leftJoin(hoteles, eq(hoteles.id, cambios.hotelId))
    .where(donde).orderBy(desc(cambios.cuando)).limit(POR_PAGINA).offset((pagina - 1) * POR_PAGINA);
  const lista = await db.select({ id: hoteles.id, nombre: hoteles.nombre }).from(hoteles).orderBy(hoteles.nombre);
  const enlace = (e: string, id: number | null) => id === null ? null : ({ articulo: `/admin/articulos/${id}`, plato: `/admin/platos/${id}`, menu: `/admin/menus/${id}`, hotel: `/admin/hoteles/${id}` } as Record<string, string>)[e] ?? null;
  return (
    <>
      <Cabecera titulo="Historial" subtitulo={`${n} cambios registrados.`} />
      <Filtros buscar="Buscar en el historial…" campos={[
        { nombre: "entidad", etiqueta: "Qué", opciones: ENTIDADES },
        { nombre: "hotel", etiqueta: "Hotel", opciones: lista.map((h) => ({ valor: String(h.id), texto: h.nombre })) },
      ]} />
      <div className="overflow-hidden rounded-xl bg-card shadow-tarjeta">
        <ul className="divide-y">
          {filas.length === 0 && <li className="p-8 text-center text-sm text-muted-foreground">Nada con este filtro.</li>}
          {filas.map(({ c, hotel }) => {
            const url = enlace(c.entidad, c.entidadId);
            return (
              <li key={c.id} className="grid gap-1 px-4 py-2.5 text-sm sm:grid-cols-[150px_1fr]">
                <span className="text-xs text-muted-foreground tabular-nums">{fechaHora(c.cuando)}</span>
                <span>
                  {url ? <a href={url} className="hover:underline">{c.resumen}</a> : c.resumen}
                  <span className="block text-xs text-muted-foreground">{c.usuarioNombre}{hotel ? ` · ${hotel}` : ""}</span>
                </span>
              </li>
            );
          })}
        </ul>
      </div>
      <Paginacion pagina={pagina} total={n} porPagina={POR_PAGINA} />
    </>
  );
}
