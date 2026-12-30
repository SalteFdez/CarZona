"use server";

import { redirect } from "next/navigation";
import { esUuid } from "../../lib/busqueda";
import { ServisRechazadoError, ingresarServis } from "../../lib/servis";
import { validarIngreso, type EstadoIngreso } from "../../lib/servis-formulario";
import { exigirEmpleado } from "../../lib/sesion";

export async function ingresarDesdeFormulario(
  _previo: EstadoIngreso,
  formData: FormData,
): Promise<EstadoIngreso> {
  const sesion = await exigirEmpleado();
  const texto = (campo: string) => String(formData.get(campo) ?? "");
  const valores = {
    presupuesto: texto("presupuesto"),
    mecanico: texto("mecanico"),
    listo: texto("listo"),
  };
  const { errores, listo } = validarIngreso(valores);
  if (Object.keys(errores).length > 0) return { error: null, errores, valores };

  const clienteId = texto("cliente_id");
  const vehiculoId = texto("vehiculo_id");
  const ids = [clienteId, vehiculoId, valores.mecanico];
  if (valores.presupuesto !== "") ids.push(valores.presupuesto);
  if (!ids.every(esUuid)) {
    return {
      error: "No pudimos leer los datos. Volvé a buscar el vehículo.",
      errores,
      valores,
    };
  }

  let id: string;
  try {
    id = await ingresarServis({
      clienteId,
      vehiculoId,
      presupuestoId: valores.presupuesto || null,
      mecanicoId: valores.mecanico,
      listoEstimado: listo!,
      creadoPor: sesion.empleadoId,
    });
  } catch (error) {
    if (error instanceof ServisRechazadoError) {
      return { error: error.message, errores, valores };
    }
    throw error;
  }
  redirect(`/servis/${id}`);
}
