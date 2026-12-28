// Quién puede hacer qué. Un solo sitio para todas las reglas: lo usan las pantallas
// (para enseñar o esconder botones) y el servidor (para dejar pasar o no cada acción).
//
// Administrador: es el máster. Ve y hace todo en todos los hoteles.
// Dentro de cada hotel hay tres perfiles:
//   - Responsable (jefe de cocina o calidad): crea, edita y verifica lo propio del hotel.
//   - Cocina: mira y oculta o muestra productos en la carta.
//   - Consulta: solo mira.
// Lo que la central asigna a un hotel, el hotel no lo edita ni lo borra (solo lo oculta),
// salvo que el administrador le dé permiso para ese elemento concreto.

export const PERFILES = ["responsable", "cocina", "consulta"] as const;
export type Perfil = (typeof PERFILES)[number];

export const NOMBRE_PERFIL: Record<Perfil, string> = {
  responsable: "Responsable",
  cocina: "Cocina",
  consulta: "Consulta",
};
export const DESCRIPCION_PERFIL: Record<Perfil, string> = {
  responsable: "Jefe de cocina o calidad. Crea, edita y verifica los productos propios.",
  cocina: "Ve la carta y oculta o muestra productos.",
  consulta: "Solo ve la carta y las fichas.",
};

export type Accion =
  | "ver"              // ver su carta y las fichas de lo que tiene
  | "ocultar"          // ocultar o mostrar productos en su carta
  | "crear"            // crear, editar y borrar ingredientes, platos y menús propios
  | "verificar"        // marcar como verificado lo propio
  | "portada"          // cambiar logo y textos de la portada de su carta
  | "invitar";         // dar acceso a otras personas de su hotel

export interface QuienEs {
  rol: "admin" | "hotel";
  perfil: Perfil;
  puedeInvitar: boolean;
  /** Solo cuenta para administradores: los de hotel verifican según su perfil. */
  puedeVerificarAdmin?: boolean;
}

const TABLA: Record<Perfil, Accion[]> = {
  responsable: ["ver", "ocultar", "crear", "verificar", "portada"],
  cocina: ["ver", "ocultar"],
  consulta: ["ver"],
};

/** ¿Puede esta persona hacer esto? (para lo propio de su hotel) */
export function puede(q: QuienEs, accion: Accion): boolean {
  if (q.rol === "admin") return accion === "verificar" ? q.puedeVerificarAdmin !== false : true;
  if (accion === "invitar") return q.puedeInvitar;
  return TABLA[q.perfil]?.includes(accion) ?? false;
}

/**
 * ¿Puede editar un ingrediente o plato concreto?
 * - Administrador: siempre.
 * - Hotel con perfil que crea: lo propio de su hotel, o lo de la central si el administrador le dio permiso.
 */
export function puedeEditarElemento(q: QuienEs & { hotelId: number | null }, elemento: { hotelId: number | null }, permisoCentral: boolean): boolean {
  if (q.rol === "admin") return true;
  if (!puede(q, "crear") || q.hotelId === null) return false;
  if (elemento.hotelId === q.hotelId) return true;
  return elemento.hotelId === null && permisoCentral;
}

/** ¿Cabe una persona más en el hotel? (el tope lo pone el administrador) */
export function cabeOtraPersona(activas: number, tope: number): boolean {
  return activas < tope;
}

/** Orden de los perfiles: nadie da a otro más de lo que tiene él. */
const RANGO: Record<Perfil, number> = { consulta: 0, cocina: 1, responsable: 2 };

/** Perfiles que esta persona puede dar al invitar o al cambiar a alguien de su hotel. */
export function perfilesQuePuedeDar(q: QuienEs): Perfil[] {
  if (q.rol === "admin") return [...PERFILES];
  if (!puede(q, "invitar")) return [];
  return PERFILES.filter((p) => RANGO[p] <= RANGO[q.perfil]);
}

/** Tabla para enseñar (pantalla de usuarios y ESTADO.md). */
export const TABLA_PERMISOS: { que: string; admin: boolean; responsable: boolean; cocina: boolean; consulta: boolean }[] = [
  { que: "Ver la carta y las fichas", admin: true, responsable: true, cocina: true, consulta: true },
  { que: "Ocultar o mostrar productos", admin: true, responsable: true, cocina: true, consulta: false },
  { que: "Crear y editar productos propios", admin: true, responsable: true, cocina: false, consulta: false },
  { que: "Verificar productos propios", admin: true, responsable: true, cocina: false, consulta: false },
  { que: "Logo y textos de la portada", admin: true, responsable: true, cocina: false, consulta: false },
  { que: "Editar algo de la central", admin: true, responsable: false, cocina: false, consulta: false },
  { que: "Dar acceso a otras personas", admin: true, responsable: false, cocina: false, consulta: false },
  { que: "Asignar menús, cartas y QR", admin: true, responsable: false, cocina: false, consulta: false },
];
