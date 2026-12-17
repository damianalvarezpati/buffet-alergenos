// Categorías de la carta.
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Cabecera, Tarjeta } from "@/components/cabecera";
import { FilaCategoria, type Cat } from "./editor";
import type { Textos } from "@/lib/constantes";

export default async function PaginaCategorias() {
  const filas = (await db.execute(sql`select c.id, c.clave, c.nombres, c.icono, c.orden,
    ((select count(*) from menu_items mi where mi.categoria_id = c.id) + (select count(*) from articulos a where a.categoria_id = c.id))::int as usos
    from categorias c order by c.orden, c.id`)).rows as unknown as Cat[];
  const siguiente = (filas.at(-1)?.orden ?? 0) + 10;
  const nueva: Cat = { id: null, clave: "", nombres: {} as Textos, icono: "🍽️", orden: siguiente, usos: 0 };
  return (
    <>
      <Cabecera titulo="Categorías" subtitulo="Los apartados de la carta. El número es el orden en que salen." />
      <Tarjeta>
        <ul className="divide-y">{filas.map((c) => <FilaCategoria key={c.id} inicial={c} />)}</ul>
      </Tarjeta>
      <div className="mt-5"><Tarjeta titulo="Nueva categoría"><ul><FilaCategoria key={`nueva-${filas.length}`} inicial={nueva} /></ul></Tarjeta></div>
    </>
  );
}
