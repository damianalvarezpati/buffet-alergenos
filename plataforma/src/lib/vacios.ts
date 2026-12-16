// Valores iniciales de los formularios (fuera de los componentes de cliente para poder usarlos en el servidor).
import type { DatosArticulo } from "@/app/acciones/articulos";

export const ARTICULO_VACIO: DatosArticulo = {
  nombre: "", nombres: {}, descripciones: {}, codigo: null, ean: null, marca: null, proveedor: null, refProveedor: null,
  gramaje: null, unidad: "g", formato: null, vidaUtilDias: null, conservacion: null, ingredientes: null,
  alergenos: {}, carneOPescado: false, cerdo: false, otroOrigenAnimal: false, nutricionPor: "g100", nutricion: {},
  fotoUrl: null, fichaUrl: null, categoriaId: null, activo: true, verificado: false,
};
