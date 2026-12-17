// Ingrediente propio del hotel (los del catálogo central solo los edita la central).
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { db, articulos, categorias } from "@/db";
import { exigirHotel } from "@/lib/sesion";
import { Cabecera } from "@/components/cabecera";
import { FormularioArticulo } from "@/components/formulario-articulo";
import { ARTICULO_VACIO } from "@/lib/vacios";

export default async function ArticuloHotel({ params }: { params: Promise<{ id: string }> }) {
  const u = await exigirHotel();
  const { id } = await params;
  const cats = (await db.select().from(categorias).orderBy(asc(categorias.orden))).map((c) => ({ id: c.id, nombre: c.nombres.es ?? c.clave, icono: c.icono }));
  if (id === "nuevo") return (<><Cabecera titulo="Nuevo ingrediente propio" /><FormularioArticulo id={null} hotelId={u.hotelId} inicial={ARTICULO_VACIO} categorias={cats} puedeVerificar={u.puedeVerificar} volver="/hotel/articulos" /></>);
  const n = Number(id);
  if (!Number.isInteger(n)) notFound();
  const [a] = await db.select().from(articulos).where(and(eq(articulos.id, n), eq(articulos.hotelId, u.hotelId!))).limit(1);
  if (!a) notFound();
  const { id: _i, hotelId: _h, creado: _c, actualizado: _a, verificadoPor, verificadoEn: _v, ...datos } = a;
  return (<><Cabecera titulo={a.nombre} /><FormularioArticulo id={n} hotelId={u.hotelId} inicial={datos as typeof ARTICULO_VACIO} categorias={cats} puedeVerificar={u.puedeVerificar} verificadoPor={verificadoPor} volver="/hotel/articulos" /></>);
}
