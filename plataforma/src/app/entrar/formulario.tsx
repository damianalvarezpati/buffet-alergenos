"use client";
import { useActionState } from "react";
import Link from "next/link";
import { entrar } from "@/app/acciones/sesion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function FormularioEntrar() {
  const [estado, accion, enviando] = useActionState(entrar, undefined);
  return (
    <form action={accion} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">Correo</Label>
        <Input id="email" name="email" type="email" autoComplete="username" required autoFocus />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="clave">Contraseña</Label>
        <Input id="clave" name="clave" type="password" autoComplete="current-password" required />
      </div>
      {estado?.error && <p className="text-sm text-negativo" role="alert">{estado.error}</p>}
      <Button type="submit" className="w-full" disabled={enviando}>{enviando ? "Entrando…" : "Entrar"}</Button>
      <Link href="/olvide" className="block py-1 text-center text-sm text-muted-foreground underline-offset-4 hover:underline">He olvidado mi contraseña</Link>
    </form>
  );
}
