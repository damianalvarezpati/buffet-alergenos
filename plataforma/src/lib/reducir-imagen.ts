// Reduce una foto en el navegador antes de subirla (las del móvil pesan varios MB
// y el servidor solo acepta envíos pequeños). Devuelve un JPG de como mucho `max` px de lado.
export async function reducirImagen(archivo: File, max = 1600, calidad = 0.86): Promise<File> {
  if (!archivo.type.startsWith("image/") || archivo.type === "image/svg+xml") return archivo;
  const bitmap = await createImageBitmap(archivo).catch(() => null);
  if (!bitmap) return archivo; // formato que el navegador no sabe abrir: se manda tal cual
  const escala = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  if (escala === 1 && archivo.size < 900_000) return archivo;
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.round(bitmap.width * escala);
  lienzo.height = Math.round(bitmap.height * escala);
  const ctx = lienzo.getContext("2d");
  if (!ctx) return archivo;
  // Los PNG (logos) conservan la transparencia
  const png = archivo.type === "image/png";
  if (!png) { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, lienzo.width, lienzo.height); }
  ctx.drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, png ? "image/png" : "image/jpeg", calidad));
  if (!blob) return archivo;
  return new File([blob], archivo.name.replace(/\.\w+$/, png ? ".png" : ".jpg"), { type: blob.type });
}
