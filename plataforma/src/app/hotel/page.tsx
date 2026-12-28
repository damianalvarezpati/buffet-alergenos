// «Mi carta»: lo que ven los clientes del hotel al escanear el QR.
import Link from "next/link";
import { eq } from "drizzle-orm";
import { ExternalLink, Plus } from "lucide-react";
import { db, categorias, hoteles } from "@/db";
import { contextoHotel } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { lineasCarta } from "@/lib/carta";
import { Cabecera } from "@/components/cabecera";
import { MiCarta } from "@/components/carta-hotel";
import { Button } from "@/components/ui/button";

export default async function PanelHotel() {
  const { u, hotelId } = await contextoHotel();
  const [h] = await db.select().from(hoteles).where(eq(hoteles.id, hotelId)).limit(1);
  const lineas = await lineasCarta(hotelId);
  const cats = new Map((await db.select().from(categorias)).map((c) => [c.id, c.nombres.es ?? c.clave]));
  // Si el mismo producto llega por dos menús, se enseña una vez (igual que en la carta del cliente)
  const vistos = new Set<string>();
  const unicas = lineas.filter((l) => { const k = `${l.tipo}-${l.refId}`; if (vistos.has(k)) return false; vistos.add(k); return true; });
  return (
    <>
      <Cabecera titulo="Mi carta" subtitulo="Lo que ven tus clientes al escanear el QR.">
        <Button asChild variant="outline" size="sm"><a href={`/h/${h.slug}`} target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Ver como cliente</a></Button>
        {puede(u, "crear") && <Button asChild size="sm"><Link href="/hotel/productos/nuevo"><Plus className="size-4" /> Nuevo</Link></Button>}
      </Cabecera>
      <MiCarta hotelId={hotelId} puedeOcultar={puede(u, "ocultar")} lineas={unicas.map((l) => ({
        itemId: l.itemId, nombre: l.nombres.es || "—", alergenos: l.alergenos, fotoUrl: l.fotoUrl, propio: l.propio, oculto: l.oculto, verificado: l.verificado,
        detalle: [(l.categoriaId && cats.get(l.categoriaId)) || "Sin familia", l.racionTexto].filter(Boolean).join(" · "),
        ruta: `/hotel/${l.tipo === "articulo" ? "articulos" : "platos"}/${l.refId}`,
      }))} />
    </>
  );
}
