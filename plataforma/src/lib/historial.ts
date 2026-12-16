// Registro de cambios: cada alta, edición o borrado queda apuntado con quién y cuándo.
import "server-only";
import { db, cambios } from "@/db";
import type { Usuario } from "./sesion";

export async function apuntar(u: Usuario, datos: {
  entidad: "articulo" | "plato" | "menu" | "hotel" | "usuario" | "categoria" | "importacion";
  entidadId?: number | null;
  accion: "crear" | "editar" | "borrar" | "verificar" | "importar" | "asignar" | "ocultar" | "mostrar";
  resumen: string;
  hotelId?: number | null;
  detalle?: unknown;
}) {
  await db.insert(cambios).values({
    usuarioId: u.id, usuarioNombre: u.nombre, hotelId: datos.hotelId ?? u.hotelId ?? null,
    entidad: datos.entidad, entidadId: datos.entidadId ?? null, accion: datos.accion,
    resumen: datos.resumen, detalle: datos.detalle ?? null,
  });
}
