import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, hoteles } from "@/db";
import { Cabecera } from "@/components/cabecera";
import { FichaHotel } from "@/components/ficha-hotel";

export default async function PaginaHotel({ params }: { params: Promise<{ id: string }> }) {
  const n = Number((await params).id);
  if (!Number.isInteger(n)) notFound();
  const [h] = await db.select().from(hoteles).where(eq(hoteles.id, n)).limit(1);
  if (!h) notFound();
  return (
    <>
      <Cabecera titulo={h.nombre} subtitulo={`${h.ciudad ? `${h.ciudad} · ` : ""}/h/${h.slug}${h.activo ? "" : " · carta desactivada"}`} />
      <FichaHotel hotelId={n} esAdmin puedeGestionarUsuarios rutaExtras={`/admin/hoteles/${n}/extras`} rutaArticulo="/admin/articulos" rutaPlato="/admin/platos" />
    </>
  );
}
