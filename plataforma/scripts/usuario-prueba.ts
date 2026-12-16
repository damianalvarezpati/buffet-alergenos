// Crea (o borra) un usuario de PRUEBAS para comprobar el panel en local.
// La contraseña queda en .env.local (PRUEBA_EMAIL / PRUEBA_CLAVE), que no se sube a GitHub.
// Uso: npm run prueba:crear   ·   npm run prueba:borrar  (bórralo antes de dar el trabajo por cerrado)
import { config } from "dotenv";
config({ path: ".env.local" });
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

const EMAIL = "prueba@alergenos.test";

async function main() {
  const { db, usuarios } = await import("../src/db");
  const env = readFileSync(".env.local", "utf8").split("\n").filter((l) => !l.startsWith("PRUEBA_"));
  await db.delete(usuarios).where(eq(usuarios.email, EMAIL));
  if (process.argv[2] === "borrar") {
    writeFileSync(".env.local", env.join("\n"));
    console.log("✓ Usuario de pruebas borrado");
    return;
  }
  const clave = randomBytes(12).toString("base64url");
  await db.insert(usuarios).values({ email: EMAIL, nombre: "Pruebas", hash: await bcrypt.hash(clave, 10), rol: "admin", puedeVerificar: true });
  writeFileSync(".env.local", env.join("\n").trimEnd() + "\n");
  appendFileSync(".env.local", `PRUEBA_EMAIL="${EMAIL}"\nPRUEBA_CLAVE="${clave}"\n`);
  console.log("✓ Usuario de pruebas creado; datos en .env.local");
}
main().catch((e) => { console.error(e); process.exit(1); });
