// Plato en el panel del hotel: propio (se edita) o de la central (se mira, salvo permiso).
import { notFound, redirect } from "next/navigation";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, articulos, categorias, platoIngredientes, platos } from "@/db";
import { contextoHotel } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { platosVisibles, puedeEditar } from "@/lib/visibilidad";
import { lineaPropia } from "@/lib/hotel-datos";
import { calcularPlatos } from "@/lib/carta";
import { articulosParaPlato } from "@/app/acciones/platos";
import { Cabecera } from "@/components/cabecera";
import { FormularioPlato } from "@/components/formulario-plato";
import { FichaLectura } from "@/components/ficha-lectura";

const CARTA_NUEVA = { mostrar: true, categoriaId: null, racionTexto: "1 ración", racionCantidad: 1, racionUnidad: "ud" as const };

export default async function PlatoHotel({ params }: { params: Promise<{ id: string }> }) {
  const { u, hotelId } = await contextoHotel();
  const { id } = await params;
  const cats = (await db.select().from(categorias).orderBy(asc(categorias.orden))).map((c) => ({ id: c.id, nombre: c.nombres.es ?? c.clave, icono: c.icono }));
  const vacio = { nombre: "", nombres: {}, descripciones: {}, fotoUrl: null, categoriaId: null, notas: null, activo: true };
  if (id === "nuevo") {
    if (!puede(u, "crear")) redirect("/hotel");
    return (<><Cabecera titulo="Nuevo plato" subtitulo="Una receta tuya: los alérgenos y valores se calculan con sus ingredientes." />
      <FormularioPlato id={null} hotelId={hotelId} inicial={vacio} lineasIniciales={[]} categorias={cats} volver="/hotel/productos" rutaFicha="/hotel/platos" carta={CARTA_NUEVA} /></>);
  }
  const n = Number(id);
  if (!Number.isInteger(n)) notFound();
  const [p] = await db.select().from(platos).where(and(eq(platos.id, n), platosVisibles(hotelId))).limit(1);
  if (!p) notFound();
  const editable = await puedeEditar(u, "plato", p);
  const ings = await db.select().from(platoIngredientes).where(eq(platoIngredientes.platoId, n)).orderBy(asc(platoIngredientes.orden));

  if (editable) {
    const arts = await articulosParaPlato(ings.map((i) => i.articuloId), hotelId);
    const lineas = ings.map((i) => ({ articulo: arts.find((a) => a.id === i.articuloId)!, cantidad: i.cantidad, unidad: i.unidad })).filter((l) => l.articulo);
    const propio = p.hotelId === hotelId;
    const linea = propio ? await lineaPropia(hotelId, "plato", n) : null;
    return (<><Cabecera titulo={p.nombres.es || p.nombre} subtitulo={propio ? undefined : "Viene de la central y tienes permiso para editarlo."} />
      <FormularioPlato id={n} hotelId={hotelId} lineasIniciales={lineas} categorias={cats} volver={propio ? "/hotel/productos" : "/hotel"} rutaFicha="/hotel/platos"
        carta={propio ? (linea ?? { ...CARTA_NUEVA, mostrar: false }) : undefined}
        inicial={{ nombre: p.nombre, nombres: p.nombres as Record<string, string>, descripciones: p.descripciones as Record<string, string>, fotoUrl: p.fotoUrl, categoriaId: p.categoriaId, notas: p.notas, activo: p.activo }} /></>);
  }
  const c = (await calcularPlatos([n])).get(n)!;
  const nombres = new Map((ings.length ? await db.select({ id: articulos.id, nombre: articulos.nombre }).from(articulos).where(inArray(articulos.id, ings.map((i) => i.articuloId))) : []).map((a) => [a.id, a.nombre]));
  return <FichaLectura nombre={p.nombres.es || p.nombre} fotoUrl={p.fotoUrl} alergenos={c.alergenos} nutricion={c.nutricion} nutricionPor="racion" verificado={c.verificado} volver="/hotel" propio={p.hotelId === hotelId}
    receta={ings.map((i) => ({ nombre: nombres.get(i.articuloId) ?? "—", cantidad: `${i.cantidad} ${i.unidad}` }))} />;
}
