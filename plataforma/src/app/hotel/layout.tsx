// Panel privado de un hotel. El administrador no entra aquí: usa la ficha del hotel en /admin.
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, hoteles } from "@/db";
import { exigirHotel } from "@/lib/sesion";
import { NavegacionAdmin } from "@/components/navegacion";

export default async function LayoutHotel({ children }: { children: React.ReactNode }) {
  const u = await exigirHotel();
  if (u.rol === "admin") redirect("/admin/hoteles");
  if (!u.hotelId) redirect("/entrar");
  const [h] = await db.select({ nombre: hoteles.nombre }).from(hoteles).where(eq(hoteles.id, u.hotelId)).limit(1);
  return (
    <div className="lg:flex">
      <NavegacionAdmin nombre={u.nombre} hotel={h?.nombre ?? "Hotel"} />
      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-10 lg:py-8">{children}</main>
    </div>
  );
}
