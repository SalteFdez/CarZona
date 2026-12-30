import { leerDecimal } from "./dinero";

export type ItemCargado = {
  clave: string;
  descripcion: string;
  cantidad: string;
  precio: string;
};

export type ErroresItem = Partial<
  Record<"descripcion" | "cantidad" | "precio", string>
>;

export type EstadoPresupuesto = {
  error: string | null;
  // Por la clave de cada ítem, para que el error siga a su fila si se quita otra.
  erroresItems: Record<string, ErroresItem>;
};

export const ESTADO_INICIAL_PRESUPUESTO: EstadoPresupuesto = {
  error: null,
  erroresItems: {},
};

export type ItemPresupuesto = {
  descripcion: string;
  cantidad: string;
  precio_unitario: string;
};

export function leerItems(formData: FormData): ItemCargado[] {
  const columna = (nombre: string) => formData.getAll(nombre).map(String);
  const descripciones = columna("descripcion");
  const cantidades = columna("cantidad");
  const precios = columna("precio");
  return columna("clave").map((clave, i) => ({
    clave,
    descripcion: descripciones[i] ?? "",
    cantidad: cantidades[i] ?? "",
    precio: precios[i] ?? "",
  }));
}

export function validarItems(cargados: ItemCargado[]): {
  items: ItemPresupuesto[];
  erroresItems: Record<string, ErroresItem>;
} {
  const items: ItemPresupuesto[] = [];
  const erroresItems: Record<string, ErroresItem> = {};
  for (const cargado of cargados) {
    const descripcion = cargado.descripcion.trim();
    const cantidad = leerDecimal(cargado.cantidad, 8);
    const precio = leerDecimal(cargado.precio);
    const errores: ErroresItem = {};
    if (descripcion === "") errores.descripcion = "Falta la descripción.";
    if (cantidad === null || Number(cantidad) === 0) {
      errores.cantidad = "Ingresá una cantidad mayor a cero, con hasta 2 decimales.";
    }
    if (precio === null) {
      errores.precio = "Ingresá un precio válido, con hasta 2 decimales.";
    }
    if (Object.keys(errores).length > 0) {
      erroresItems[cargado.clave] = errores;
    } else {
      items.push({
        descripcion,
        cantidad: cantidad!,
        precio_unitario: precio!,
      });
    }
  }
  return { items, erroresItems };
}
