"use server";

import { revalidatePath } from "next/cache";
import { esUuid } from "../../lib/busqueda";
import {
  ComprobanteRechazadoError,
  definirComprobante,
} from "../../lib/comprobantes";
import { exigirAdmin } from "../../lib/sesion";

export async function definirDesdeFormulario(
  _previo: string | null,
  formData: FormData,
): Promise<string | null> {
  const sesion = await exigirAdmin();
  const tipo = formData.get("tipo");
  const servisId = formData.get("servis_id");
  const ventaId = formData.get("venta_id");
  const operacion = esUuid(servisId)
    ? { servisId }
    : esUuid(ventaId)
      ? { ventaId }
      : null;
  if (!operacion || (tipo !== "X" && tipo !== "ARCA")) {
    return "No pudimos leer los datos. Actualizá la página.";
  }

  try {
    await definirComprobante(tipo, operacion, sesion.empleadoId);
  } catch (error) {
    if (error instanceof ComprobanteRechazadoError) return error.message;
    throw error;
  }
  revalidatePath("servisId" in operacion ? `/servis/${servisId}` : `/ventas/${ventaId}`);
  return null;
}
