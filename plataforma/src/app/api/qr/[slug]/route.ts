// QR de la carta de un hotel, en PNG (para imprimir) o SVG (para imprenta, sin pérdida).
import QRCode from "qrcode";
import { hotelPorSlug } from "@/lib/carta";

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const hotel = await hotelPorSlug(slug);
  if (!hotel) return new Response("Hotel no encontrado", { status: 404 });
  const base = process.env.URL_PUBLICA ?? new URL(req.url).origin;
  const destino = `${base}/h/${hotel.slugCarta}`;
  const formato = new URL(req.url).searchParams.get("formato") === "svg" ? "svg" : "png";
  const nombreArchivo = `qr-${hotel.slugCarta}.${formato}`;
  const opciones = { errorCorrectionLevel: "M" as const, margin: 2, color: { dark: "#1F2022", light: "#FFFFFF" } };
  if (formato === "svg") {
    const svg = await QRCode.toString(destino, { ...opciones, type: "svg", width: 1024 });
    return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Content-Disposition": `inline; filename="${nombreArchivo}"` } });
  }
  const png = await QRCode.toBuffer(destino, { ...opciones, width: 1200 });
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Content-Disposition": `inline; filename="${nombreArchivo}"` } });
}
