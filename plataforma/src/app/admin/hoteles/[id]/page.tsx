import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { Eye } from "lucide-react";
import { db, hoteles } from "@/db";
import { entrarComoHotel } from "@/app/acciones/hoteles";
import { Cabecera } from "@/components/cabecera";
import { FichaHotel } from "@/components/ficha-hotel";
import { Button } from "@/components/ui/button";

export default async function PaginaHotel({ params }: { params: Promise<{ id: string }> }) {
  const n = Number((await params).id);
  if (!Number.isInteger(n)) notFound();
  const [h] = await db.select().from(hoteles).where(eq(hoteles.id, n)).limit(1);
  if (!h) notFound();
  return (
    <>
      <Cabecera titulo={h.nombre} subtitulo={`${h.ciudad ? `${h.ciudad} · ` : ""}/h/${h.slug}${h.activo ? "" : " · carta desactivada"}`}>
        <form action={entrarComoHotel.bind(null, n)}><Button size="sm"><Eye className="size-4" /> Ver como el hotel</Button></form>
      </Cabecera>
      <FichaHotel hotelId={n} />
    </>
  );
}
