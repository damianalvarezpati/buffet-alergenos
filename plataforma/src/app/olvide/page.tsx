// Pedir el enlace para cambiar la contraseña.
import { MarcoEntrada } from "./marco";
import { FormOlvide } from "./formularios";

export const metadata = { title: "Recuperar la contraseña" };

export default function PaginaOlvide() {
  return <MarcoEntrada><FormOlvide /></MarcoEntrada>;
}
