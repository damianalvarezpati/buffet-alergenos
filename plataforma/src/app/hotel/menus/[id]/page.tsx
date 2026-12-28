// Menú propio del hotel (solo los suyos; los de la central se ven en «Mi carta»).
import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, categorias, menus } from "@/db";
import { contextoHotel } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { menuExtras } from "@/lib/hotel-datos";
import { lineasParaEditor } from "@/app/acciones/menus-datos";
import { Cabecera } from "@/components/cabecera";
import { EditorMenu } from "@/components/editor-menu";

export default async function MenuHotel({ params }: { params: Promise<{ id: string }> }) {
  const { u, hotelId } = await contextoHotel();
  if (!puede(u, "crear")) redirect("/hotel");
  const n = Number((await params).id);
  if (!Number.isInteger(n)) notFound();
  const [m] = await db.select().from(menus).where(and(eq(menus.id, n), eq(menus.hotelId, hotelId))).limit(1);
  if (!m) notFound();
  const principal = (await menuExtras(hotelId)) === n;
  const lineas = await lineasParaEditor(n);
  const cats = (await db.select().from(categorias).orderBy(asc(categorias.orden))).map((c) => ({ id: c.id, nombre: c.nombres.es ?? c.clave, icono: c.icono }));
  return (
    <>
      <Cabecera titulo={principal ? "Mis productos en la carta" : m.nombre} subtitulo={principal ? "Tus productos y platos que salen en tu carta, con su ración." : "Menú propio de tu hotel."} />
      <EditorMenu menuId={n} nombre={m.nombre} descripcion={m.descripcion} lineas={lineas} categorias={cats} hotelId={hotelId} soloLineas={principal} />
    </>
  );
}
