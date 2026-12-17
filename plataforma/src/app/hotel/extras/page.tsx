// Extras propios del hotel: productos que solo salen en su carta.
import { asc } from "drizzle-orm";
import { db, categorias } from "@/db";
import { exigirHotel } from "@/lib/sesion";
import { menuExtras } from "@/app/acciones/hoteles";
import { lineasParaEditor } from "@/app/acciones/menus-datos";
import { Cabecera } from "@/components/cabecera";
import { EditorMenu } from "@/components/editor-menu";

export default async function ExtrasHotel() {
  const u = await exigirHotel();
  const id = await menuExtras(u.hotelId!);
  const lineas = await lineasParaEditor(id);
  const cats = (await db.select().from(categorias).orderBy(asc(categorias.orden))).map((c) => ({ id: c.id, nombre: c.nombres.es ?? c.clave, icono: c.icono }));
  return (
    <>
      <Cabecera titulo="Extras propios" subtitulo="Productos que solo salen en la carta de tu hotel. Puedes usar los del catálogo central o crear los tuyos desde «Mi carta»." />
      <EditorMenu menuId={id} nombre="Extras" descripcion={null} lineas={lineas} categorias={cats} hotelId={u.hotelId} soloLineas />
    </>
  );
}
