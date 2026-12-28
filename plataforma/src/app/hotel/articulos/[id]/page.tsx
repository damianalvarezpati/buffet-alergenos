// Ficha de un ingrediente en el panel del hotel.
// Propio: se edita con el formulario por bloques. De la central: solo se mira, salvo que la central haya dado permiso.
import { notFound, redirect } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, articulos, categorias } from "@/db";
import { contextoHotel } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { articulosVisibles, puedeEditar } from "@/lib/visibilidad";
import { lineaPropia } from "@/lib/hotel-datos";
import { ARTICULO_VACIO } from "@/lib/vacios";
import { Cabecera } from "@/components/cabecera";
import { FormularioArticulo } from "@/components/formulario-articulo";
import { FormularioProducto } from "@/components/formulario-producto";
import { FichaLectura } from "@/components/ficha-lectura";

export default async function ArticuloHotel({ params }: { params: Promise<{ id: string }> }) {
  const { u, hotelId } = await contextoHotel();
  const { id } = await params;
  const cats = (await db.select().from(categorias).orderBy(asc(categorias.orden))).map((c) => ({ id: c.id, nombre: c.nombres.es ?? c.clave, icono: c.icono }));
  if (id === "nuevo") {
    if (!puede(u, "crear")) redirect("/hotel");
    return (<><Cabecera titulo="Nuevo producto" subtitulo="Algo que compras o haces tú y no te da la central." />
      <FormularioProducto hotelId={hotelId} id={null} inicial={ARTICULO_VACIO} categorias={cats} puedeVerificar={u.puedeVerificar} volver="/hotel/productos"
        enCarta={{ mostrar: true, categoriaId: null, racionTexto: "1 ud", racionCantidad: 1, racionUnidad: "ud" }} /></>);
  }
  const n = Number(id);
  if (!Number.isInteger(n)) notFound();
  const [a] = await db.select().from(articulos).where(and(eq(articulos.id, n), articulosVisibles(hotelId))).limit(1);
  if (!a) notFound();
  const { id: _i, hotelId: _h, creado: _c, actualizado: _a, verificadoPor, verificadoEn: _v, origenHotelId: _o, extra: _e, ...datos } = a;
  const editable = await puedeEditar(u, "articulo", a);

  if (a.hotelId === hotelId && editable) {
    const linea = await lineaPropia(hotelId, "articulo", n);
    return (<><Cabecera titulo={a.nombres.es || a.nombre} />
      <FormularioProducto hotelId={hotelId} id={n} inicial={datos as typeof ARTICULO_VACIO} categorias={cats} puedeVerificar={u.puedeVerificar} verificadoPor={verificadoPor} volver="/hotel/productos"
        enCarta={linea ?? { mostrar: false, categoriaId: a.categoriaId, racionTexto: "1 ud", racionCantidad: 1, racionUnidad: "ud" }} /></>);
  }
  if (a.hotelId === null && editable) {
    return (<><Cabecera titulo={a.nombre} subtitulo="Viene de la central y tienes permiso para editarlo." />
      <FormularioArticulo id={n} inicial={datos as typeof ARTICULO_VACIO} categorias={cats} puedeVerificar={u.puedeVerificar} verificadoPor={verificadoPor} volver="/hotel" sinBorrar /></>);
  }
  return <FichaLectura nombre={a.nombres.es || a.nombre} fotoUrl={a.fotoUrl} alergenos={a.alergenos} nutricion={a.nutricion} nutricionPor={a.nutricionPor}
    ingredientes={a.ingredientes} verificado={a.verificado} volver="/hotel" propio={a.hotelId === hotelId} detalle={[a.marca, a.gramaje ? `${a.gramaje} ${a.unidad}` : null].filter(Boolean).join(" · ")} />;
}
