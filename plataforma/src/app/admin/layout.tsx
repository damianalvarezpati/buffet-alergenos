import { exigirAdmin } from "@/lib/sesion";
import { NavegacionAdmin } from "@/components/navegacion";

export default async function LayoutAdmin({ children }: { children: React.ReactNode }) {
  const u = await exigirAdmin();
  return (
    <div className="lg:flex">
      <NavegacionAdmin nombre={u.nombre} />
      <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-10 lg:py-8">{children}</main>
    </div>
  );
}
