import { sql } from "drizzle-orm";
import { db } from "@/db";
import { Cabecera } from "@/components/cabecera";
import { FormularioNuevoHotel } from "./formulario";

export default async function NuevoHotel() {
  const menus = (await db.execute(sql`select m.id, m.nombre, (select count(*) from menu_items mi where mi.menu_id = m.id)::int as productos from menus m where m.hotel_id is null order by m.nombre`)).rows as { id: number; nombre: string; productos: number }[];
  return (<><Cabecera titulo="Nuevo hotel" subtitulo="Al crearlo se genera su carta y su QR." /><FormularioNuevoHotel menus={menus} /></>);
}
