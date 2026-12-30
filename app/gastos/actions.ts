"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { hoyEnArgentina } from "../../lib/dias";
import {
  egresoInicial,
  leerEgreso,
  validarGasto,
  validarPago,
  type EstadoEgreso,
} from "../../lib/gasto-formulario";
import {
  EgresoRechazadoError,
  anularEgreso,
  registrarGasto,
  registrarPago,
} from "../../lib/gastos";
import { exigirAdmin } from "../../lib/sesion";
import { esUuid } from "../../lib/uuid";

type Envio = { claveEnvio: string; cargadoPor: string };

async function guardar<T>(
  formData: FormData,
  validar: (
    valores: EstadoEgreso["valores"],
  ) => { datos: T; errores: null } | { datos: null; errores: EstadoEgreso["errores"] },
  registrar: (datos: T & Envio) => Promise<string>,
): Promise<EstadoEgreso> {
  const sesion = await exigirAdmin();
  const valores = leerEgreso(formData);
  const claveEnvio = String(formData.get("clave_envio") ?? "");
  const rechazo = { guardado: false, error: null, errores: {}, valores, claveEnvio };
  if (!esUuid(claveEnvio)) {
    return { ...rechazo, error: "Recargá la página y volvé a intentarlo." };
  }
  const { datos, errores } = validar(valores);
  if (errores) return { ...rechazo, errores };

  try {
    await registrar({ ...datos, claveEnvio, cargadoPor: sesion.empleadoId });
  } catch (error) {
    if (error instanceof EgresoRechazadoError) {
      return { ...rechazo, error: error.message };
    }
    throw error;
  }
  revalidatePath("/gastos");
  return { ...egresoInicial(randomUUID(), hoyEnArgentina()), guardado: true };
}

export async function guardarGasto(
  _previo: EstadoEgreso,
  formData: FormData,
): Promise<EstadoEgreso> {
  return guardar(formData, validarGasto, registrarGasto);
}

export async function guardarPago(
  _previo: EstadoEgreso,
  formData: FormData,
): Promise<EstadoEgreso> {
  return guardar(formData, validarPago, registrarPago);
}

export async function anular(formData: FormData): Promise<void> {
  const sesion = await exigirAdmin();
  const origen = formData.get("origen");
  if (origen !== "gasto" && origen !== "pago") return;
  await anularEgreso(origen, String(formData.get("id") ?? ""), sesion.empleadoId);
  revalidatePath("/gastos");
}
