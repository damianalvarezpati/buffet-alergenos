// «+ Nuevo»: elegir qué se crea.
import { redirect } from "next/navigation";
import { contextoHotel } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { Cabecera } from "@/components/cabecera";
import { ElegirNuevo } from "./elegir";

export default async function Nuevo() {
  const { u } = await contextoHotel();
  if (!puede(u, "crear")) redirect("/hotel");
  return (<><Cabecera titulo="Nuevo" subtitulo="¿Qué quieres añadir?" /><ElegirNuevo /></>);
}
