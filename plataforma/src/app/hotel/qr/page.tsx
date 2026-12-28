// QR del hotel: tarjeta lista para imprimir y, para el responsable, logo y textos de la portada.
import { asc, eq } from "drizzle-orm";
import { db, cartas, hoteles } from "@/db";
import { contextoHotel } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { Cabecera, Tarjeta } from "@/components/cabecera";
import { TarjetaQR } from "@/components/tarjeta-qr";
import { DatosHotelFormulario } from "@/components/panel-hotel";

export default async function QrHotel() {
  const { u, hotelId } = await contextoHotel();
  const [h] = await db.select().from(hoteles).where(eq(hoteles.id, hotelId)).limit(1);
  const extra = await db.select().from(cartas).where(eq(cartas.hotelId, hotelId)).orderBy(asc(cartas.id));
  const lista = [{ slug: h.slug, nombre: "Carta principal" }, ...extra.filter((c) => c.activo).map((c) => ({ slug: c.slug, nombre: c.nombre }))];
  return (
    <>
      <Cabecera titulo="QR" subtitulo="Imprímelo y ponlo en el buffet. Siempre lleva a tu carta al día." />
      <div className="space-y-5">
        <Tarjeta><TarjetaQR cartas={lista} hotel={h.nombre} logo={h.logoUrl} /></Tarjeta>
        {puede(u, "portada") && (
          <Tarjeta titulo="Portada de tu carta" descripcion="Lo primero que ven tus clientes al abrirla.">
            <DatosHotelFormulario id={h.id} esAdmin={false} inicial={{
              nombre: h.nombre, slug: h.slug, ciudad: h.ciudad, logoUrl: h.logoUrl, activo: h.activo, notas: null,
              textos: { titulo: (h.textos.titulo ?? {}) as Record<string, string>, subtitulo: (h.textos.subtitulo ?? {}) as Record<string, string> },
            }} />
          </Tarjeta>
        )}
      </div>
    </>
  );
}
