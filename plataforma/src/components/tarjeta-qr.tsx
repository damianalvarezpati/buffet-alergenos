"use client";
// Tarjeta del QR lista para imprimir: logo del hotel, «Escanéame · Alérgenos» y marco fino.
// Se dibuja en el navegador con la letra Inter de la marca; sale en PNG (300 ppp) y PDF (A6, o 4 en un A4).
import { useEffect, useRef, useState } from "react";
import { Download, FileDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ANCHO = 1240; // A6 (105 × 148 mm) a 300 ppp
const ALTO = 1748;
const CREMA = "#F7F5F0";
const OSCURO = "#1F2022";
const GRIS = "#6B6A66";

type Idioma = "es" | "en" | "de";
const TEXTOS: Record<Idioma, { escanea: string; alergenos: string }> = {
  es: { escanea: "Escanéame", alergenos: "Alérgenos" },
  en: { escanea: "Scan me", alergenos: "Allergens" },
  de: { escanea: "Scan mich", alergenos: "Allergene" },
};

function cargar(src: string) {
  return new Promise<HTMLImageElement>((ok, mal) => {
    const i = new Image();
    i.crossOrigin = "anonymous";
    i.onload = () => ok(i);
    i.onerror = () => mal(new Error(`No se pudo cargar ${src}`));
    i.src = src;
  });
}

/** Texto centrado con espacio entre letras (como los títulos de la marca). */
function texto(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, espacio: number) {
  const letras = [...t];
  const anchos = letras.map((l) => ctx.measureText(l).width);
  const total = anchos.reduce((a, b) => a + b, 0) + espacio * (letras.length - 1);
  let cx = x - total / 2;
  letras.forEach((l, i) => { ctx.fillText(l, cx, y); cx += anchos[i] + espacio; });
}

function redondeado(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function dibujar(lienzo: HTMLCanvasElement, d: { slug: string; hotel: string; logo: string | null; idiomas: Idioma[] }) {
  await document.fonts.load("300 40px Inter");
  await document.fonts.load("600 40px Inter");
  await document.fonts.load("400 40px Inter");
  const ctx = lienzo.getContext("2d")!;
  lienzo.width = ANCHO; lienzo.height = ALTO;
  ctx.fillStyle = CREMA; ctx.fillRect(0, 0, ANCHO, ALTO);
  // Marco doble y fino
  ctx.strokeStyle = OSCURO; ctx.lineWidth = 3;
  redondeado(ctx, 56, 56, ANCHO - 112, ALTO - 112, 40); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.globalAlpha = 0.45;
  redondeado(ctx, 76, 76, ANCHO - 152, ALTO - 152, 28); ctx.stroke();
  ctx.globalAlpha = 1;

  // Logo arriba
  let y = 200;
  const logo = await cargar(d.logo ?? "/marca/logo-h.png").catch(() => cargar("/marca/logo-h.png"));
  const lw = 700, lh = Math.min(140, (logo.height / logo.width) * lw);
  const lwReal = lh === 140 ? (logo.width / logo.height) * 140 : lw;
  ctx.drawImage(logo, (ANCHO - lwReal) / 2, y, lwReal, lh);
  y += lh + 70;

  // «Escanéame» en los idiomas elegidos
  ctx.textBaseline = "alphabetic"; ctx.fillStyle = OSCURO;
  const [principal, ...otros] = d.idiomas.length ? d.idiomas : (["es"] as Idioma[]);
  ctx.font = "300 96px Inter";
  texto(ctx, TEXTOS[principal].escanea.toUpperCase(), ANCHO / 2, y + 90, 14);
  y += 90;
  if (otros.length) {
    ctx.font = "400 34px Inter"; ctx.fillStyle = GRIS;
    texto(ctx, otros.map((i) => TEXTOS[i].escanea).join("  ·  ").toUpperCase(), ANCHO / 2, y + 62, 6);
    y += 62;
  }

  // QR en un cuadro blanco
  const lado = 720, qy = y + 60;
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(31,32,34,0.10)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  redondeado(ctx, (ANCHO - lado) / 2, qy, lado, lado, 36); ctx.fill();
  ctx.shadowColor = "transparent";
  const qr = await cargar(`/api/qr/${d.slug}?formato=svg`);
  ctx.drawImage(qr, (ANCHO - 640) / 2, qy + 40, 640, 640);
  y = qy + lado + 96;

  // «Alérgenos»
  ctx.fillStyle = OSCURO; ctx.font = "600 44px Inter";
  texto(ctx, TEXTOS[principal].alergenos.toUpperCase(), ANCHO / 2, y, 9);
  if (otros.length) {
    ctx.fillStyle = GRIS; ctx.font = "400 34px Inter";
    texto(ctx, otros.map((i) => TEXTOS[i].alergenos).join("  ·  "), ANCHO / 2, y + 54, 2);
  }

  // Nombre del hotel abajo, con una raya fina encima
  ctx.fillStyle = OSCURO; ctx.globalAlpha = 0.35; ctx.fillRect(ANCHO / 2 - 50, ALTO - 250, 100, 2); ctx.globalAlpha = 1;
  ctx.font = "600 34px Inter";
  texto(ctx, d.hotel.toUpperCase(), ANCHO / 2, ALTO - 180, 8);
}

export function TarjetaQR({ cartas, hotel, logo }: { cartas: { slug: string; nombre: string }[]; hotel: string; logo: string | null }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [slug, setSlug] = useState(cartas[0]?.slug ?? "");
  const [idiomas, setIdiomas] = useState<Idioma[]>(["es", "en", "de"]);
  // La tarjeta está lista cuando lo dibujado coincide con lo elegido
  const clave = `${slug}|${idiomas.join(",")}`;
  const [dibujada, setDibujada] = useState("");
  const listo = dibujada === clave;

  useEffect(() => {
    if (!lienzo.current || !slug) return;
    let vigente = true;
    dibujar(lienzo.current, { slug, hotel, logo, idiomas })
      .then(() => { if (vigente) setDibujada(clave); })
      .catch((e) => { console.error(e); toast.error("No se pudo preparar la tarjeta. Recarga la página."); });
    return () => { vigente = false; };
  }, [clave, slug, hotel, logo, idiomas]);

  const nombreArchivo = `qr-${slug}`;
  function png() {
    lienzo.current?.toBlob((b) => { if (b) bajar(b, `${nombreArchivo}-tarjeta.png`); }, "image/png");
  }
  async function pdf(cuatro: boolean) {
    const { PDFDocument } = await import("pdf-lib");
    const doc = await PDFDocument.create();
    const datos = await new Promise<ArrayBuffer>((ok) => lienzo.current!.toBlob((b) => b!.arrayBuffer().then(ok), "image/png"));
    const img = await doc.embedPng(datos);
    const mm = 72 / 25.4;
    if (!cuatro) {
      const p = doc.addPage([105 * mm, 148 * mm]);
      p.drawImage(img, { x: 0, y: 0, width: 105 * mm, height: 148 * mm });
    } else {
      // A4 con 4 tarjetas A6 (se corta en cruz)
      const p = doc.addPage([210 * mm, 297 * mm]);
      for (const [x, y] of [[0, 148.5], [105, 148.5], [0, 0.5], [105, 0.5]]) p.drawImage(img, { x: x * mm, y: y * mm, width: 105 * mm, height: 148 * mm });
    }
    doc.setTitle(`QR · ${hotel}`);
    bajar(new Blob([await doc.save() as BlobPart], { type: "application/pdf" }), `${nombreArchivo}${cuatro ? "-4-en-A4" : "-A6"}.pdf`);
  }

  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,20rem)_1fr] md:items-start">
      <div className="mx-auto w-full max-w-[20rem] overflow-hidden rounded-xl shadow-tarjeta">
        <canvas ref={lienzo} className={cn("block h-auto w-full transition-opacity", !listo && "opacity-40")} aria-label="Vista previa de la tarjeta del QR" />
      </div>
      <div className="space-y-4">
        {cartas.length > 1 && (
          <div className="space-y-1.5">
            <p className="text-sm font-medium">Carta</p>
            <div className="flex flex-wrap gap-2">
              {cartas.map((c) => (
                <button key={c.slug} type="button" onClick={() => setSlug(c.slug)} aria-pressed={slug === c.slug}
                  className={cn("min-h-10 rounded-full border px-3.5 text-sm", slug === c.slug ? "border-azul-noche bg-azul-noche text-white" : "bg-card hover:bg-accent")}>{c.nombre}</button>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Idiomas de la tarjeta</p>
          <div className="flex gap-2">
            {(["es", "en", "de"] as Idioma[]).map((i) => {
              const on = idiomas.includes(i);
              return <button key={i} type="button" aria-pressed={on} onClick={() => setIdiomas(on ? idiomas.filter((x) => x !== i) : (["es", "en", "de"] as Idioma[]).filter((x) => x === i || idiomas.includes(x)))}
                className={cn("min-h-10 min-w-14 rounded-full border px-3 text-sm font-medium uppercase", on ? "border-azul-noche bg-azul-noche text-white" : "bg-card hover:bg-accent")}>{i}</button>;
            })}
          </div>
        </div>
        <div className="grid gap-2 sm:max-w-sm">
          <Button className="h-11" disabled={!listo} onClick={() => pdf(false)}><FileDown className="size-4" /> PDF para imprenta (A6)</Button>
          <Button variant="outline" className="h-11" disabled={!listo} onClick={() => pdf(true)}><FileDown className="size-4" /> PDF con 4 tarjetas en un A4</Button>
          <Button variant="outline" className="h-11" disabled={!listo} onClick={png}><Download className="size-4" /> Imagen PNG en alta</Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Solo el código: <a className="underline" href={`/api/qr/${slug}?formato=png`} download={`${nombreArchivo}.png`}>PNG</a> · <a className="underline" href={`/api/qr/${slug}?formato=svg`} download={`${nombreArchivo}.svg`}>SVG</a>
        </p>
      </div>
    </div>
  );
}

function bajar(b: Blob, nombre: string) {
  const url = URL.createObjectURL(b);
  const a = document.createElement("a");
  a.href = url; a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
