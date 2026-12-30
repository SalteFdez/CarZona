"use server";

import { redirect } from "next/navigation";
import { esUuid } from "../../lib/busqueda";
import {
  leerItems,
  validarItems,
  type EstadoPresupuesto,
} from "../../lib/presupuesto-formulario";
import { VehiculoAjenoError, crearPresupuesto } from "../../lib/presupuestos";
import { exigirEmpleado } from "../../lib/sesion";

const VEHICULO_AJENO = "Ese vehículo no está vinculado a ese cliente. Volvé a buscarlo.";

export async function guardarPresupuesto(
  _previo: EstadoPresupuesto,
  formData: FormData,
): Promise<EstadoPresupuesto> {
  const sesion = await exigirEmpleado();

  const clienteId = formData.get("cliente_id");
  const vehiculoId = formData.get("vehiculo_id");
  if (!esUuid(clienteId) || !esUuid(vehiculoId)) {
    return { error: VEHICULO_AJENO, erroresItems: {} };
  }

  const cargados = leerItems(formData);
  if (cargados.length === 0) {
    return { error: "Agregá al menos un ítem.", erroresItems: {} };
  }
  const { items, erroresItems } = validarItems(cargados);
  if (Object.keys(erroresItems).length > 0) {
    return { error: "Revisá los ítems marcados.", erroresItems };
  }

  let id: string;
  try {
    id = await crearPresupuesto({
      clienteId,
      vehiculoId,
      creadoPor: sesion.empleadoId,
      items,
    });
  } catch (error) {
    if (error instanceof VehiculoAjenoError) {
      return { error: VEHICULO_AJENO, erroresItems: {} };
    }
    throw error;
  }
  redirect(`/presupuestos/${id}`);
}
