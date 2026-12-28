"use client";
// Tarjeta del QR lista para imprimir: un titular que invita a escanear, el QR, iconos de alérgenos y marco fino.
// Se dibuja en el navegador con la letra Inter de la marca; sale en PNG (300 ppp) y PDF (A6, o 4 en un A4).
import { useEffect, useRef, useState } from "react";
import { Download, FileDown } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ICONOS } from "@/lib/iconos";

const ANCHO = 1240; // A6 (105 × 148 mm) a 300 ppp
const ALTO = 1748;
const CREMA = "#F7F5F0";
const OSCURO = "#1F2022";
const GRIS = "#6B6A66";

type Idioma = "es" | "en" | "de";
type Texto = Record<Idioma, string>;

/** Tres mensajes para elegir: entre la etiqueta sobria y un anuncio que invite a escanear. */
export const MENSAJES: { id: string; corto: string; titulo: Texto; sub: Texto }[] = [
  {
    id: "que-lleva", corto: "¿Qué lleva tu desayuno?",
    titulo: { es: "¿Qué lleva tu desayuno?", en: "What’s in your breakfast?", de: "Was steckt in Ihrem Frühstück?" },
    sub: { es: "Alérgenos, dietas y calorías de cada producto.", en: "Allergens, diets and calories for every item.", de: "Allergene, Ernährung und Kalorien zu jedem Produkt." },
  },
  {
    id: "vegano", corto: "¿Vegano? ¿Sin gluten?",
    titulo: { es: "¿Vegano? ¿Sin gluten? ¿Sin lactosa?", en: "Vegan? Gluten-free? Lactose-free?", de: "Vegan? Glutenfrei? Laktosefrei?" },
    sub: { es: "Alérgenos, dietas y calorías de todo el buffet.", en: "Allergens, diets and calories for the whole buffet.", de: "Allergene, Ernährung und Kalorien für das ganze Buffet." },
  },
  {
    id: "a-tu-manera", corto: "Tu desayuno, a tu manera",
    titulo: { es: "Tu desayuno, a tu manera.", en: "Your breakfast, your way.", de: "Ihr Frühstück, Ihre Wahl." },
    sub: { es: "Alérgenos, dietas y valores nutricionales.", en: "Allergens, diets and nutrition facts.", de: "Allergene, Ernährung und Nährwerte." },
  },
];
const LLAMADA: Texto = { es: "Escanea y elige", en: "Scan & choose", de: "Scannen & wählen" };
// Los alérgenos que más se reconocen, y la hoja de «vegano» para que se entienda que también hay dietas
const ICONOS_TARJETA = ["gluten", "lacteos", "huevo", "frutos_cascara", "cacahuete", "soja", "vegano"] as const;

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

/** Parte un texto en líneas que quepan en el ancho dado. */
function lineas(ctx: CanvasRenderingContext2D, t: string, ancho: number) {
  const res: string[] = [];
  let actual = "";
  for (const p of t.split(" ")) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (ctx.measureText(prueba).width > ancho && actual) { res.push(actual); actual = p; } else actual = prueba;
  }
  if (actual) res.push(actual);
  return res;
}

/** Icono de alérgeno o dieta: círculo de su color con el dibujo en blanco (como en la carta). */
function icono(ctx: CanvasRenderingContext2D, clave: string, cx: number, cy: number, d: number) {
  const [color, trazo] = ICONOS[clave];
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(cx, cy, d / 2, 0, Math.PI * 2); ctx.fill();
  const lado = d * 0.62;
  ctx.save();
  ctx.translate(cx - lado / 2, cy - lado / 2); ctx.scale(lado / 24, lado / 24);
  ctx.strokeStyle = "#FFFFFF"; ctx.lineWidth = 1.7; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.stroke(new Path2D(trazo));
  ctx.restore();
}

async function dibujar(lienzo: HTMLCanvasElement, d: { slug: string; logo: string | null; idiomas: Idioma[]; mensaje: string }) {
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

  const m = MENSAJES.find((x) => x.id === d.mensaje) ?? MENSAJES[0];
  const [principal, ...otros] = d.idiomas.length ? d.idiomas : (["es"] as Idioma[]);

  // Logo pequeño arriba: con una vez basta
  const logo = await cargar(d.logo ?? "/marca/logo-h.png").catch(() => cargar("/marca/logo-h.png"));
  const lh = 58, lw = Math.min(560, (logo.width / logo.height) * lh);
  ctx.drawImage(logo, (ANCHO - lw) / 2, 150, lw, (logo.height / logo.width) * lw);

  // Titular grande (anuncio) y una línea que dice qué hay dentro
  ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = OSCURO;
  ctx.font = "300 82px Inter";
  let y = 330;
  for (const l of lineas(ctx, m.titulo[principal], 1040)) { ctx.fillText(l, ANCHO / 2, y); y += 94; }
  y -= 30;
  ctx.font = "400 38px Inter"; ctx.fillStyle = GRIS;
  for (const l of lineas(ctx, m.sub[principal], 960)) { y += 50; ctx.fillText(l, ANCHO / 2, y); }
  if (otros.length) {
    ctx.font = "italic 300 31px Inter";
    y += 22;
    for (const i of otros) { y += 44; ctx.fillText(m.titulo[i], ANCHO / 2, y); }
  }

  // QR en un cuadro blanco
  // El QR ocupa el sitio que deja el titular (más pequeño si el titular va en dos líneas)
  const qy = Math.max(y + 64, 640);
  const lado = Math.min(640, 1585 - 290 - qy);
  ctx.fillStyle = "#FFFFFF";
  ctx.shadowColor = "rgba(31,32,34,0.10)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 6;
  redondeado(ctx, (ANCHO - lado) / 2, qy, lado, lado, 32); ctx.fill();
  ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  const qr = await cargar(`/api/qr/${d.slug}?formato=svg`);
  const dentro = lado * 0.88;
  ctx.drawImage(qr, (ANCHO - dentro) / 2, qy + (lado - dentro) / 2, dentro, dentro);
  y = qy + lado;

  // Fila de iconos de colores: se entiende de qué va sin leer
  const di = 84, hueco = 22, n = ICONOS_TARJETA.length;
  const total = n * di + (n - 1) * hueco + 18; // un poco más de aire antes de la hoja de «vegano»
  let cx = (ANCHO - total) / 2 + di / 2;
  ICONOS_TARJETA.forEach((k, i) => {
    if (i === n - 1) cx += 18;
    icono(ctx, k, cx, y + 60 + di / 2, di);
    cx += di + hueco;
  });
  y += 60 + di;

  // Llamada a la acción
  ctx.fillStyle = OSCURO; ctx.font = "600 42px Inter"; ctx.textAlign = "left";
  texto(ctx, LLAMADA[principal].toUpperCase(), ANCHO / 2, y + 96, 8);
  if (otros.length) {
    ctx.fillStyle = GRIS; ctx.font = "400 30px Inter";
    texto(ctx, otros.map((i) => LLAMADA[i]).join("  ·  "), ANCHO / 2, y + 146, 1);
  }
}

export function TarjetaQR({ cartas, hotel, logo }: { cartas: { slug: string; nombre: string }[]; hotel: string; logo: string | null }) {
  const lienzo = useRef<HTMLCanvasElement>(null);
  const [slug, setSlug] = useState(cartas[0]?.slug ?? "");
  const [idiomas, setIdiomas] = useState<Idioma[]>(["es", "en", "de"]);
  const [mensaje, setMensaje] = useState(MENSAJES[0].id);
  // La tarjeta está lista cuando lo dibujado coincide con lo elegido
  const clave = `${slug}|${idiomas.join(",")}|${mensaje}`;
  const [dibujada, setDibujada] = useState("");
  const listo = dibujada === clave;

  useEffect(() => {
    if (!lienzo.current || !slug) return;
    let vigente = true;
    dibujar(lienzo.current, { slug, logo, idiomas, mensaje })
      .then(() => { if (vigente) setDibujada(clave); })
      .catch((e) => { console.error(e); toast.error("No se pudo preparar la tarjeta. Recarga la página."); });
    return () => { vigente = false; };
  }, [clave, slug, logo, idiomas, mensaje]);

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
          <p className="text-sm font-medium">Mensaje</p>
          <div className="flex flex-wrap gap-2">
            {MENSAJES.map((x) => (
              <button key={x.id} type="button" onClick={() => setMensaje(x.id)} aria-pressed={mensaje === x.id}
                className={cn("min-h-10 rounded-full border px-3.5 text-sm", mensaje === x.id ? "border-azul-noche bg-azul-noche text-white" : "bg-card hover:bg-accent")}>{x.corto}</button>
            ))}
          </div>
        </div>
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
