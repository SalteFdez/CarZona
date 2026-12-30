"use server";

import { revalidatePath } from "next/cache";
import type { EstadoCierre } from "../../components/formulario-cierre";
import { CierreRechazadoError, cerrarCaja } from "../../lib/caja";
import { esDiaRegistrable } from "../../lib/dias";
import { leerDecimal } from "../../lib/dinero";
import { exigirAdmin } from "../../lib/sesion";

const MONTO_INVALIDO = "Escribí un monto, por ejemplo 15.000,50. Si no hay, poné 0.";

export async function cerrarDesdeFormulario(
  _previo: EstadoCierre,
  formData: FormData,
): Promise<EstadoCierre> {
  const sesion = await exigirAdmin();
  const dia = formData.get("dia");
  const saldoInicial = leerDecimal(String(formData.get("saldo") ?? ""));
  const contado = leerDecimal(String(formData.get("contado") ?? ""));
  const errores: EstadoCierre["errores"] = {};
  if (saldoInicial === null) errores.saldo = MONTO_INVALIDO;
  if (contado === null) errores.contado = MONTO_INVALIDO;
  if (saldoInicial === null || contado === null) {
    return { guardado: false, error: null, errores };
  }
  if (!esDiaRegistrable(dia)) {
    return { guardado: false, error: "No se puede cerrar ese día.", errores };
  }

  try {
    await cerrarCaja({ dia, saldoInicial, contado, cerradoPor: sesion.empleadoId });
  } catch (error) {
    if (error instanceof CierreRechazadoError) {
      return { guardado: false, error: error.message, errores };
    }
    throw error;
  }
  revalidatePath("/caja");
  return { guardado: true, error: null, errores };
}
