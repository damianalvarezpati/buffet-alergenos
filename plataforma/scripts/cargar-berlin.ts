// Carga inicial: crea el usuario administrador e importa la web de Berlin Mitte
// (Excel, fotos y logo) como primer hotel de la plataforma.
// Uso: npm run cargar:berlin   (se puede repetir: actualiza en vez de duplicar)
import { config } from "dotenv";
config({ path: ".env.local" });

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { put } from "@vercel/blob";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

const RAIZ = join(process.cwd(), "..");
const LLAVERO = "Alérgenos · administrador";
const EMAIL_ADMIN = process.env.ADMIN_EMAIL ?? "damianalvarezpati@gmail.com";

async function main() {
  const { db, usuarios, hoteles } = await import("../src/db");
  const { leerLibro, importarExcelBuffet } = await import("../src/lib/importar");

  // 1. Administrador (la contraseña se guarda en el Llavero del Mac, no en ningún archivo)
  const [yaHay] = await db.select().from(usuarios).where(eq(usuarios.email, EMAIL_ADMIN)).limit(1);
  if (!yaHay) {
    const clave = randomBytes(9).toString("base64url");
    execFileSync("security", ["add-generic-password", "-U", "-a", EMAIL_ADMIN, "-s", LLAVERO, "-w", clave]);
    await db.insert(usuarios).values({ email: EMAIL_ADMIN, nombre: "Damian", hash: await bcrypt.hash(clave, 10), rol: "admin", puedeVerificar: true });
    console.log(`✓ Administrador creado (${EMAIL_ADMIN}). Contraseña en el Llavero: «${LLAVERO}».`);
  } else console.log("· El administrador ya existía");

  // 2. Fotos de los productos → almacén de fotos
  const fotos = new Map<string, string>();
  const archivos = readdirSync(join(RAIZ, "fotos")).filter((f) => /^\d{3}\.jpg$/.test(f));
  for (const f of archivos) {
    const b = await put(`fotos/berlin-mitte/${f}`, readFileSync(join(RAIZ, "fotos", f)), { access: "public", allowOverwrite: true, contentType: "image/jpeg" });
    fotos.set(f, b.url);
  }
  console.log(`✓ ${fotos.size} fotos subidas`);

  // 3. Excel → categorías, artículos, menú y hotel
  const buf = readFileSync(join(RAIZ, "productos.xlsx"));
  const libro = leerLibro(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
  const r = await importarExcelBuffet(libro, {
    menuNombre: "Desayuno buffet · Berlin Mitte", prefijoCodigo: "BER-", fotos,
    hotel: { nombre: "Catalonia Berlin Mitte", slug: "berlin-mitte" },
  });
  console.log(`✓ ${r.articulos} artículos, ${r.enMenu} en el menú`);
  r.avisos.forEach((a) => console.log("  aviso:", a));

  // 4. Logo del hotel
  const logo = await put("logos/berlin-mitte.png", readFileSync(join(RAIZ, "marca", "logo-h.png")), { access: "public", allowOverwrite: true, contentType: "image/png" });
  await db.update(hoteles).set({ logoUrl: logo.url }).where(eq(hoteles.id, r.hotelId!));
  console.log("✓ Hotel «Catalonia Berlin Mitte» listo en /h/berlin-mitte");
}

main().catch((e) => { console.error("✗ Error en la carga:", e); process.exit(1); });
