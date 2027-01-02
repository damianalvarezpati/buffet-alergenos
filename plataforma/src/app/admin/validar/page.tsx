// Validar: los productos importados, uno a uno, deslizando la tarjeta.
import { recuento, siguientes } from "@/app/acciones/validar";
import { Validador } from "./validador";

export const metadata = { title: "Validar productos" };

export default async function PaginaValidar() {
  const [lote, cuenta] = await Promise.all([siguientes(), recuento()]);
  return <Validador inicial={lote} cuentaInicial={cuenta} />;
}
