// Personas de tu hotel: solo para quien la central deja invitar a otros.
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, hoteles, usuarios } from "@/db";
import { contextoHotel } from "@/lib/sesion";
import { perfilesQuePuedeDar, puede } from "@/lib/roles";
import { fechaHora } from "@/lib/formato";
import { Cabecera, Tarjeta } from "@/components/cabecera";
import { UsuariosDelHotel } from "@/components/panel-hotel";

export default async function PersonasHotel() {
  const { u, hotelId } = await contextoHotel();
  // Sin permiso para invitar no hay nada que ver aquí
  if (!puede(u, "invitar")) redirect("/hotel");
  const [h] = await db.select({ maxUsuarios: hoteles.maxUsuarios }).from(hoteles).where(eq(hoteles.id, hotelId)).limit(1);
  const gente = await db.select().from(usuarios).where(eq(usuarios.hotelId, hotelId)).orderBy(usuarios.nombre);
  return (
    <>
      <Cabecera titulo="Personas" subtitulo={`Quién entra en tu panel. Puedes dar acceso hasta a ${h.maxUsuarios} personas.`} />
      <Tarjeta>
        <UsuariosDelHotel hotelId={hotelId} esAdmin={false} yo={u.id} tope={h.maxUsuarios} daPerfiles={perfilesQuePuedeDar(u)} usuarios={gente.map((p) => ({
          id: p.id, nombre: p.nombre, email: p.email, perfil: p.perfil, puedeInvitar: p.puedeInvitar, activo: p.activo,
          ultimoAcceso: p.ultimoAcceso ? fechaHora(p.ultimoAcceso) : null,
        }))} />
      </Tarjeta>
    </>
  );
}
