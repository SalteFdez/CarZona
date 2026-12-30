export type EstadoLogin = { error: string | null; email: string };

export const LOGIN_INICIAL: EstadoLogin = { error: null, email: "" };

export type ValoresEmpleado = { nombre: string; email: string; rol: string };

export type EstadoEmpleado = {
  guardado: string | null;
  errores: Partial<Record<"nombre" | "email" | "contrasena" | "rol", string>>;
  valores: ValoresEmpleado;
};

export const EMPLEADO_INICIAL: EstadoEmpleado = {
  guardado: null,
  errores: {},
  valores: { nombre: "", email: "", rol: "empleado" },
};

export const LARGO_MINIMO_CONTRASENA = 8;

export function validarEmpleado(
  valores: ValoresEmpleado,
  contrasena: string,
): EstadoEmpleado["errores"] {
  const errores: EstadoEmpleado["errores"] = {};
  if (valores.nombre.trim() === "") errores.nombre = "Falta el nombre.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valores.email.trim())) {
    errores.email = "Ingresá un email válido.";
  }
  if (contrasena.length < LARGO_MINIMO_CONTRASENA) {
    errores.contrasena = `La contraseña necesita al menos ${LARGO_MINIMO_CONTRASENA} caracteres.`;
  }
  if (valores.rol !== "admin" && valores.rol !== "empleado") {
    errores.rol = "Elegí un rol.";
  }
  return errores;
}
