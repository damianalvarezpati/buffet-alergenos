import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/sesion";

// La raíz manda a cada uno a su panel
export default async function Inicio() {
  const u = await usuarioActual();
  redirect(!u ? "/entrar" : u.rol === "admin" ? "/admin" : "/hotel");
}
