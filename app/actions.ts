"use server";

import {
  PatenteRepetidaError,
  registrarClienteYVehiculo,
} from "../lib/registro";
import { exigirEmpleado } from "../lib/sesion";
import {
  VALORES_VACIOS,
  normalizarPatente,
  validarRegistro,
  type EstadoRegistro,
  type Valores,
} from "../lib/validacion";

function texto(formData: FormData, campo: string): string {
  return String(formData.get(campo) ?? "");
}

function leerValores(formData: FormData): Valores {
  return {
    nombre: texto(formData, "nombre"),
    telefono: texto(formData, "telefono"),
    patente: texto(formData, "patente"),
    marca: texto(formData, "marca"),
    modelo: texto(formData, "modelo"),
    consentimiento: formData.get("consentimiento") === "on",
    consentimientoWhatsapp: formData.get("consentimiento_whatsapp") === "on",
  };
}

export async function registrarDesdeFormulario(
  _previo: EstadoRegistro,
  formData: FormData,
): Promise<EstadoRegistro> {
  await exigirEmpleado();
  const valores = leerValores(formData);
  const errores = validarRegistro(valores);
  if (Object.keys(errores).length > 0) {
    return { confirmacion: null, errores, valores };
  }

  try {
    const confirmacion = await registrarClienteYVehiculo({
      nombre: valores.nombre.trim(),
      telefono: valores.telefono.trim(),
      patente: normalizarPatente(valores.patente),
      marca: valores.marca.trim(),
      modelo: valores.modelo.trim(),
      consentimiento: valores.consentimiento,
      consentimientoWhatsapp: valores.consentimientoWhatsapp,
    });
    return { confirmacion, errores: {}, valores: VALORES_VACIOS };
  } catch (error) {
    if (error instanceof PatenteRepetidaError) {
      return {
        confirmacion: null,
        errores: { patente: "Ese vehículo ya está registrado." },
        valores,
      };
    }
    throw error;
  }
}
