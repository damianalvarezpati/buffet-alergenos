// Datos públicos de la carta de un hotel (solo lectura). Lo pide public/carta.html.
import { NextResponse } from "next/server";
import { cartaPublica } from "@/lib/carta";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  try {
    const carta = await cartaPublica(slug);
    if (!carta) return NextResponse.json({ error: "Hotel no encontrado" }, { status: 404 });
    // Caché corta: un cambio en el panel se ve en la carta en menos de un minuto
    return NextResponse.json(carta, { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } });
  } catch (e) {
    console.error("Error al montar la carta", slug, e);
    return NextResponse.json({ error: "No se pudo cargar la carta" }, { status: 500 });
  }
}
