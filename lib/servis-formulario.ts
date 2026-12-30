import { leerFechaYHora } from "./fechas";

export type EstadoIngreso = {
  error: string | null;
  errores: { mecanico?: string; listo?: string };
  valores: { presupuesto: string; mecanico: string; listo: string };
};

export function ingresoInicial(presupuesto = ""): EstadoIngreso {
  return {
    error: null,
    errores: {},
    valores: { presupuesto, mecanico: "", listo: "" },
  };
}

export function validarIngreso(
  valores: EstadoIngreso["valores"],
  ahora = new Date(),
): { errores: EstadoIngreso["errores"]; listo: Date | null } {
  const errores: EstadoIngreso["errores"] = {};
  if (valores.mecanico === "") errores.mecanico = "Elegí el mecánico.";
  const listo = leerFechaYHora(valores.listo);
  if (!listo) errores.listo = "Indicá para cuándo va a estar listo.";
  else if (listo <= ahora) errores.listo = "Esa fecha ya pasó.";
  return { errores, listo };
}
