// Panel de un hotel. Lo usa su gente; el administrador también puede entrar «como el hotel».
import { eq } from "drizzle-orm";
import { db, hoteles } from "@/db";
import { contextoHotel } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { salirDeHotel } from "@/app/acciones/hoteles";
import { NavegacionAdmin } from "@/components/navegacion";

export default async function LayoutHotel({ children }: { children: React.ReactNode }) {
  const { u, hotelId, comoAdmin } = await contextoHotel();
  const [h] = await db.select({ nombre: hoteles.nombre }).from(hoteles).where(eq(hoteles.id, hotelId)).limit(1);
  return (
    <div className="lg:flex">
      <NavegacionAdmin nombre={u.nombre} hotel={h?.nombre ?? "Hotel"} permisos={{ crear: puede(u, "crear"), invitar: puede(u, "invitar") }} />
      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
        {comoAdmin && (
          <form action={salirDeHotel} className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-azul-noche px-4 py-2.5 text-sm text-white">
            <span>Estás viendo <b className="font-semibold">{h?.nombre}</b> como el hotel.</span>
            <button className="shrink-0 rounded-full bg-white/15 px-3 py-1 text-xs font-medium hover:bg-white/25">Volver a la central</button>
          </form>
        )}
        {children}
      </main>
    </div>
  );
}
