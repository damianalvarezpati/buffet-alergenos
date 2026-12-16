// Conexión a la base de datos (Neon por HTTP: funciona igual en el Mac y en Vercel).
import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as esquema from "./esquema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("Falta DATABASE_URL: ejecuta `npx vercel env pull .env.local`.");

export const db = drizzle(neon(url), { schema: esquema });
export * from "./esquema";
