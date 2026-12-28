// Menú de productos propios de un hotel, editado por el administrador.
import { redirect } from "next/navigation";
import { menuExtras } from "@/lib/hotel-datos";

export default async function ExtrasHotel({ params }: { params: Promise<{ id: string }> }) {
  const n = Number((await params).id);
  redirect(`/admin/menus/${await menuExtras(n)}`);
}
