// Poner una contraseña nueva desde el enlace del correo.
import Link from "next/link";
import { eq } from "drizzle-orm";
import { db, usuarios } from "@/db";
import { huellaClave, leerRecuperacion } from "@/lib/recuperar-clave";
import { MarcoEntrada } from "../olvide/marco";
import { FormRestablecer } from "../olvide/formularios";

export const metadata = { title: "Contraseña nueva" };

export default async function PaginaRestablecer({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const datos = await leerRecuperacion(t);
  const [u] = datos ? await db.select().from(usuarios).where(eq(usuarios.id, datos.uid)).limit(1) : [];
  const vale = !!(datos && t && u?.activo && huellaClave(u.hash) === datos.huella);

  return (
    <MarcoEntrada>
      {vale ? (
        <FormRestablecer token={t!} email={u!.email} />
      ) : (
        <div className="space-y-3 text-center" role="alert">
          <p className="text-lg font-semibold">Este enlace ya no vale</p>
          <p className="text-sm text-muted-foreground">Caduca a la hora y solo sirve una vez. Pide otro.</p>
          <Link href="/olvide" className="mt-2 grid h-10 place-items-center rounded-md bg-primary text-sm font-medium text-primary-foreground">Pedir otro enlace</Link>
        </div>
      )}
    </MarcoEntrada>
  );
}
