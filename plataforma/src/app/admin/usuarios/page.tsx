import { asc, eq } from "drizzle-orm";
import { db, hoteles, usuarios } from "@/db";
import { exigirAdmin } from "@/lib/sesion";
import { Cabecera } from "@/components/cabecera";
import { fechaHora } from "@/lib/formato";
import { GestionUsuarios } from "./gestion";

export default async function PaginaUsuarios() {
  const yo = await exigirAdmin();
  const filas = await db.select({ u: usuarios, hotel: hoteles.nombre }).from(usuarios).leftJoin(hoteles, eq(hoteles.id, usuarios.hotelId)).orderBy(asc(usuarios.rol), asc(hoteles.nombre), asc(usuarios.nombre));
  const lista = await db.select({ id: hoteles.id, nombre: hoteles.nombre }).from(hoteles).orderBy(hoteles.nombre);
  return (
    <>
      <Cabecera titulo="Usuarios" subtitulo="Quién entra y qué puede hacer. Los hoteles no dan acceso a nadie salvo que tú se lo permitas." />
      <GestionUsuarios yo={yo.id} hoteles={lista} usuarios={filas.map(({ u, hotel }) => ({
        id: u.id, nombre: u.nombre, email: u.email, rol: u.rol, hotel, perfil: u.perfil, puedeInvitar: u.puedeInvitar, puedeVerificar: u.puedeVerificar, activo: u.activo,
        ultimoAcceso: u.ultimoAcceso ? fechaHora(u.ultimoAcceso) : null,
      }))} />
    </>
  );
}
