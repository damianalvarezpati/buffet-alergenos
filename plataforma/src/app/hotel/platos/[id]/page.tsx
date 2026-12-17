// Plato propio del hotel.
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, categorias, platoIngredientes, platos } from "@/db";
import { exigirHotel } from "@/lib/sesion";
import { articulosParaPlato } from "@/app/acciones/platos";
import { Cabecera } from "@/components/cabecera";
import { FormularioPlato } from "@/components/formulario-plato";

export default async function PlatoHotel({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirHotel();
  const { id } = await params;
  const cats = (await db.select().from(categorias).orderBy(asc(categorias.orden))).map((c) => ({ id: c.id, nombre: c.nombres.es ?? c.clave, icono: c.icono }));
  const vacio = { nombre: "", nombres: {}, descripciones: {}, fotoUrl: null, categoriaId: null, notas: null, activo: true };
  if (id === "nuevo") return (<><Cabecera titulo="Nuevo plato propio" /><FormularioPlato id={null} hotelId={u.hotelId} inicial={vacio} lineasIniciales={[]} categorias={cats} volver="/hotel/platos" /></>);
  const n = Number(id);
  if (!Number.isInteger(n)) notFound();
  const [p] = await db.select().from(platos).where(and(eq(platos.id, n), eq(platos.hotelId, u.hotelId!))).limit(1);
  if (!p) notFound();
  const ings = await db.select().from(platoIngredientes).where(eq(platoIngredientes.platoId, n)).orderBy(asc(platoIngredientes.orden));
  const arts = await articulosParaPlato(ings.map((i) => i.articuloId));
  const lineas = ings.map((i) => ({ articulo: arts.find((a) => a.id === i.articuloId)!, cantidad: i.cantidad, unidad: i.unidad })).filter((l) => l.articulo);
  return (<><Cabecera titulo={p.nombre} /><FormularioPlato id={n} hotelId={u.hotelId} lineasIniciales={lineas} categorias={cats} volver="/hotel/platos"
    inicial={{ nombre: p.nombre, nombres: p.nombres as Record<string, string>, descripciones: p.descripciones as Record<string, string>, fotoUrl: p.fotoUrl, categoriaId: p.categoriaId, notas: p.notas, activo: p.activo }} /></>);
}
