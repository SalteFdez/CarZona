"use server";

import { revalidatePath } from "next/cache";
import {
  EMPLEADO_INICIAL,
  validarEmpleado,
  type EstadoEmpleado,
} from "../../lib/acceso";
import {
  AccesoRechazadoError,
  EmailRepetidoError,
  cambiarAcceso,
  crearEmpleado,
} from "../../lib/empleados";
import { exigirAdmin, type Rol } from "../../lib/sesion";

export async function altaEmpleado(
  _previo: EstadoEmpleado,
  formData: FormData,
): Promise<EstadoEmpleado> {
  await exigirAdmin();
  const texto = (campo: string) => String(formData.get(campo) ?? "");
  const valores = {
    nombre: texto("nombre"),
    email: texto("email"),
    rol: texto("rol"),
  };
  const contrasena = texto("contrasena");
  const errores = validarEmpleado(valores, contrasena);
  if (Object.keys(errores).length > 0) {
    return { guardado: null, errores, valores };
  }

  try {
    const empleado = await crearEmpleado({
      nombre: valores.nombre.trim(),
      email: valores.email.trim().toLowerCase(),
      contrasena,
      rol: valores.rol as Rol,
    });
    revalidatePath("/empleados");
    return { ...EMPLEADO_INICIAL, guardado: empleado.nombre };
  } catch (error) {
    if (error instanceof EmailRepetidoError) {
      return {
        guardado: null,
        errores: { email: "Ese email ya tiene acceso." },
        valores,
      };
    }
    throw error;
  }
}

export async function cambiarAccesoDesdeFormulario(
  _previo: string | null,
  formData: FormData,
): Promise<string | null> {
  const sesion = await exigirAdmin();
  try {
    await cambiarAcceso(
      sesion.empleadoId,
      String(formData.get("empleadoId") ?? ""),
      formData.get("activo") === "true",
    );
  } catch (error) {
    if (error instanceof AccesoRechazadoError) return error.message;
    throw error;
  }
  revalidatePath("/empleados");
  return null;
}
