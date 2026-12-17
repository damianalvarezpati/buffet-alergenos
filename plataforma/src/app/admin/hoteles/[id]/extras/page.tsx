// Extras propios de un hotel, editados por el administrador.
import { redirect } from "next/navigation";
import { menuExtras } from "@/app/acciones/hoteles";

export default async function ExtrasHotel({ params }: { params: Promise<{ id: string }> }) {
  const n = Number((await params).id);
  redirect(`/admin/menus/${await menuExtras(n)}`);
}
