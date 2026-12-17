import { eq } from "drizzle-orm";
import { db, hoteles } from "@/db";
import { exigirHotel } from "@/lib/sesion";
import { Cabecera } from "@/components/cabecera";
import { FichaHotel } from "@/components/ficha-hotel";

export default async function PanelHotel() {
  const u = await exigirHotel();
  const [h] = await db.select().from(hoteles).where(eq(hoteles.id, u.hotelId!)).limit(1);
  return (
    <>
      <Cabecera titulo={h.nombre} subtitulo="Tu carta de alérgenos: lo que ven los clientes al escanear el QR." />
      <FichaHotel hotelId={h.id} esAdmin={false} puedeGestionarUsuarios={u.puedeVerificar} rutaExtras="/hotel/extras" rutaArticulo="/hotel/articulos" rutaPlato="/hotel/platos" />
    </>
  );
}
