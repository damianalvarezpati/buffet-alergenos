import { Cabecera } from "@/components/cabecera";
import { Importador, SubidaFotos } from "./importador";

export default function PaginaImportar() {
  return (
    <>
      <Cabecera titulo="Importar" subtitulo="Carga masiva de ingredientes desde Excel o CSV (listas de proveedores, fichas técnicas…), y fotos en bloque." />
      <div className="space-y-6"><Importador /><SubidaFotos /></div>
    </>
  );
}
