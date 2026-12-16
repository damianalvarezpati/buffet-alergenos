import { redirect } from "next/navigation";
import { usuarioActual } from "@/lib/sesion";
import { FormularioEntrar } from "./formulario";

export default async function PaginaEntrar() {
  const u = await usuarioActual();
  if (u) redirect(u.rol === "admin" ? "/admin" : "/hotel");
  return (
    <main className="grid min-h-dvh place-items-center px-5">
      <div className="w-full max-w-sm">
        <p className="mb-1 text-center text-[13px] font-light tracking-[0.32em]">CATALONIA</p>
        <h1 className="mb-8 text-center text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">Alérgenos · Panel</h1>
        <div className="rounded-xl bg-card p-6 shadow-tarjeta">
          <FormularioEntrar />
        </div>
        <p className="mt-6 text-center text-xs text-muted-foreground">Acceso solo para personal autorizado.</p>
      </div>
    </main>
  );
}
