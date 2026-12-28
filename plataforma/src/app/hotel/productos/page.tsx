// «Mis productos»: lo que ha creado el hotel (ingredientes, platos y menús propios).
import Link from "next/link";
import { redirect } from "next/navigation";
import { asc, eq } from "drizzle-orm";
import { BookOpen, ChefHat, ChevronRight, Package, Plus } from "lucide-react";
import { db, articulos, menuItems, menus, platos } from "@/db";
import { contextoHotel } from "@/lib/sesion";
import { puede } from "@/lib/roles";
import { menuExtras } from "@/lib/hotel-datos";
import { Cabecera } from "@/components/cabecera";
import { CirculosAlergenos } from "@/components/alergenos";
import { Button } from "@/components/ui/button";

function Fila({ href, icono: I, foto, titulo, sub, extra }: { href: string; icono: typeof Package; foto?: string | null; titulo: string; sub: string; extra?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex min-h-16 items-center gap-3 px-3 py-2.5 hover:bg-accent/60 sm:px-4">
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-azul-noche/[0.07]">
          {foto ? <img src={foto} alt="" className="size-full object-cover" loading="lazy" /> : <I className="size-5 text-azul-noche" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium leading-snug">{titulo}</span>
          <span className="block text-xs text-muted-foreground">{sub}</span>
          {extra && <span className="mt-1 block">{extra}</span>}
        </span>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}

function Grupo({ titulo, vacio, children, n }: { titulo: string; vacio: string; children: React.ReactNode; n: number }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-semibold uppercase tracking-[0.08em] text-muted-foreground">{titulo} · {n}</h2>
      {n ? <ul className="divide-y overflow-hidden rounded-2xl bg-card shadow-tarjeta">{children}</ul>
        : <p className="rounded-2xl border border-dashed px-4 py-5 text-sm text-muted-foreground">{vacio}</p>}
    </section>
  );
}

export default async function MisProductos() {
  const { u, hotelId } = await contextoHotel();
  if (!puede(u, "crear")) redirect("/hotel");
  const principal = await menuExtras(hotelId);
  const [arts, pls, mns] = await Promise.all([
    db.select().from(articulos).where(eq(articulos.hotelId, hotelId)).orderBy(asc(articulos.nombre)),
    db.select().from(platos).where(eq(platos.hotelId, hotelId)).orderBy(asc(platos.nombre)),
    db.select().from(menus).where(eq(menus.hotelId, hotelId)).orderBy(asc(menus.id)),
  ]);
  const enCarta = new Set((await db.select({ a: menuItems.articuloId, p: menuItems.platoId }).from(menuItems).where(eq(menuItems.menuId, principal)))
    .map((r) => (r.a ? `a${r.a}` : `p${r.p}`)));
  return (
    <>
      <Cabecera titulo="Mis productos" subtitulo="Lo que creas tú. Solo lo ve tu hotel.">
        <Button asChild size="sm"><Link href="/hotel/productos/nuevo"><Plus className="size-4" /> Nuevo</Link></Button>
      </Cabecera>
      <div className="space-y-6">
        <Grupo titulo="Productos" n={arts.length} vacio="Aún no tienes productos propios. Pulsa «Nuevo» para crear el primero.">
          {arts.map((a) => <Fila key={a.id} href={`/hotel/articulos/${a.id}`} icono={Package} foto={a.fotoUrl} titulo={a.nombres.es || a.nombre}
            sub={[enCarta.has(`a${a.id}`) ? "En tu carta" : "No sale en tu carta", a.verificado ? "verificado" : "sin verificar"].join(" · ")}
            extra={<CirculosAlergenos alergenos={a.alergenos} tam={16} vacio="" />} />)}
        </Grupo>
        <Grupo titulo="Platos" n={pls.length} vacio="Ningún plato propio. Un plato es una receta: sus alérgenos salen de sus ingredientes.">
          {pls.map((p) => <Fila key={p.id} href={`/hotel/platos/${p.id}`} icono={ChefHat} foto={p.fotoUrl} titulo={p.nombres.es || p.nombre} sub={enCarta.has(`p${p.id}`) ? "En tu carta" : "No sale en tu carta"} />)}
        </Grupo>
        <Grupo titulo="Menús" n={mns.length} vacio="">
          {mns.map((m) => <Fila key={m.id} href={`/hotel/menus/${m.id}`} icono={BookOpen} titulo={m.id === principal ? "Mis productos en la carta" : m.nombre}
            sub={m.id === principal ? "Lo que añades desde aquí sale en tu carta" : "Menú propio"} />)}
        </Grupo>
      </div>
    </>
  );
}
