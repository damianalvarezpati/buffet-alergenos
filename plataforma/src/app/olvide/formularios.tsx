"use client";
// Formularios de recuperar la contraseña: pedir el correo y poner la nueva.
import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { pedirRecuperacion, restablecerClave, type EstadoOlvide, type EstadoRestablecer } from "@/app/acciones/recuperar";

const Volver = () => (
  <Link href="/entrar" className="block py-2 text-center text-sm font-medium text-muted-foreground underline-offset-4 hover:underline">
    Volver a entrar
  </Link>
);

export function FormOlvide() {
  const [estado, accion, enviando] = useActionState<EstadoOlvide, FormData>(pedirRecuperacion, {});
  if (estado.enviado)
    return (
      <div className="flex flex-col items-center gap-3 text-center" role="status">
        <span className="grid size-12 place-items-center rounded-xl bg-muted"><MailCheck className="size-6" aria-hidden /></span>
        <p className="text-lg font-semibold">Mira tu correo</p>
        <p className="text-sm text-muted-foreground">Si ese correo tiene cuenta, te acabamos de mandar un enlace para poner una contraseña nueva. Vale 1 hora. Mira también en spam.</p>
        <Volver />
      </div>
    );
  return (
    <form action={accion} className="space-y-4">
      <div>
        <p className="text-lg font-semibold">¿Has olvidado la contraseña?</p>
        <p className="text-sm text-muted-foreground">Escribe tu correo y te mandamos un enlace para poner una nueva.</p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="email">Correo</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required autoFocus />
      </div>
      {estado.error && <p className="text-sm text-negativo" role="alert">{estado.error}</p>}
      <Button type="submit" className="w-full" disabled={enviando}>{enviando ? "Mandando…" : "Mandar el enlace"}</Button>
      <Volver />
    </form>
  );
}

export function FormRestablecer({ token, email }: { token: string; email: string }) {
  const [estado, accion, enviando] = useActionState<EstadoRestablecer, FormData>(restablecerClave, {});
  const [ver, setVer] = useState(false);
  // Controlados: si hay un error, lo escrito no se borra
  const [valores, setValores] = useState({ clave: "", repetir: "" });
  const campo = (id: "clave" | "repetir", etiqueta: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{etiqueta}</Label>
      <div className="relative">
        <Input id={id} name={id} value={valores[id]} onChange={(e) => setValores((v) => ({ ...v, [id]: e.target.value }))} type={ver ? "text" : "password"} autoComplete="new-password" required minLength={10} className="pr-11" />
        <button type="button" onClick={() => setVer((v) => !v)} className="absolute right-0 top-0 grid h-full w-11 place-items-center text-muted-foreground" aria-label={ver ? "Ocultar contraseña" : "Mostrar contraseña"}>
          {ver ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      </div>
    </div>
  );
  return (
    <form action={accion} className="space-y-4">
      <input type="hidden" name="t" value={token} />
      {/* Para que el Llavero guarde la contraseña nueva con el correo bueno */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly tabIndex={-1} aria-hidden className="sr-only" />
      <div>
        <p className="text-lg font-semibold">Contraseña nueva</p>
        <p className="text-sm text-muted-foreground">Al menos 10 caracteres. Al guardarla entras directamente.</p>
      </div>
      {campo("clave", "Contraseña nueva")}
      {campo("repetir", "Repítela")}
      {estado.error && <p className="text-sm text-negativo" role="alert">{estado.error}</p>}
      <Button type="submit" className="w-full" disabled={enviando}>{enviando ? "Guardando…" : "Guardar y entrar"}</Button>
    </form>
  );
}
