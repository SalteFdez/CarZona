"use server";

import { redirect } from "next/navigation";
import { esMedio } from "../../lib/medios";
import { leerItems, validarItems } from "../../lib/presupuesto-formulario";
import { exigirEmpleado } from "../../lib/sesion";
import type { EstadoVenta } from "../../lib/venta-formulario";
import { VentaRechazadaError, registrarVenta } from "../../lib/ventas";
import { esUuid } from "../../lib/uuid";

export async function guardarVenta(
  _previo: EstadoVenta,
  formData: FormData,
): Promise<EstadoVenta> {
  const sesion = await exigirEmpleado();

  const clave = formData.get("clave_envio");
  const medio = formData.get("medio");
  const cargados = leerItems(formData);
  const { items, erroresItems } = validarItems(cargados);
  const estado: EstadoVenta = {
    error: null,
    errorMedio: esMedio(medio) ? null : "Elegí el medio de pago.",
    erroresItems,
    medio: esMedio(medio) ? medio : "",
  };
  if (!esUuid(clave)) {
    return { ...estado, error: "Abrí una venta nueva y volvé a cargarla." };
  }
  if (cargados.length === 0) {
    return { ...estado, error: "Agregá al menos un ítem." };
  }
  if (!esMedio(medio) || Object.keys(erroresItems).length > 0) {
    return { ...estado, error: "Revisá los datos marcados." };
  }

  let id: string;
  try {
    id = await registrarVenta({
      clave,
      vendidoPor: sesion.empleadoId,
      medio,
      items,
    });
  } catch (error) {
    if (error instanceof VentaRechazadaError) {
      return { ...estado, error: error.message };
    }
    throw error;
  }
  redirect(`/ventas/${id}`);
}
