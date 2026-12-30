import { esDia, hoyEnArgentina } from "./dias";
import { leerDecimal } from "./dinero";
import { esMedio, type Medio } from "./medios";
import { esUuid } from "./uuid";

export const TIPOS_PAGO = {
  sueldo: "Sueldo",
  jornal: "Jornal",
  adelanto: "Adelanto",
} as const;

export type TipoPago = keyof typeof TIPOS_PAGO;

export type ValoresEgreso = {
  fecha: string;
  concepto: string;
  empleado: string;
  tipo: string;
  monto: string;
  medio: string;
};

export type EstadoEgreso = {
  guardado: boolean;
  error: string | null;
  errores: Partial<Record<keyof ValoresEgreso, string>>;
  valores: ValoresEgreso;
  // Cambia después de cada alta: así reenviar no duplica y cargar otro igual sí se puede.
  claveEnvio: string;
};

export function egresoInicial(claveEnvio: string, fecha: string): EstadoEgreso {
  return {
    guardado: false,
    error: null,
    errores: {},
    valores: { fecha, concepto: "", empleado: "", tipo: "", monto: "", medio: "" },
    claveEnvio,
  };
}

export function leerEgreso(formData: FormData): ValoresEgreso {
  const texto = (campo: string) => String(formData.get(campo) ?? "");
  return {
    fecha: texto("fecha"),
    concepto: texto("concepto"),
    empleado: texto("empleado"),
    tipo: texto("tipo"),
    monto: texto("monto"),
    medio: texto("medio"),
  };
}

type Comunes = { fecha: string; monto: string; medio: Medio };
type Validado<T> =
  | { datos: T; errores: null }
  | { datos: null; errores: EstadoEgreso["errores"] };

function erroresComunes(valores: ValoresEgreso): EstadoEgreso["errores"] {
  const errores: EstadoEgreso["errores"] = {};
  if (!esDia(valores.fecha) || valores.fecha < "2020-01-01") {
    errores.fecha = "Ingresá una fecha válida.";
  } else if (valores.fecha > hoyEnArgentina()) {
    errores.fecha = "La fecha no puede ser futura.";
  }
  const monto = leerDecimal(valores.monto);
  if (monto === null || Number(monto) === 0) {
    errores.monto = "Ingresá un monto mayor a cero, con hasta 2 decimales.";
  }
  if (!esMedio(valores.medio)) errores.medio = "Elegí el medio de pago.";
  return errores;
}

function comunes(valores: ValoresEgreso): Comunes {
  return {
    fecha: valores.fecha,
    monto: leerDecimal(valores.monto)!,
    medio: valores.medio as Medio,
  };
}

export function validarGasto(
  valores: ValoresEgreso,
): Validado<Comunes & { concepto: string }> {
  const errores = erroresComunes(valores);
  const concepto = valores.concepto.trim();
  if (concepto === "") errores.concepto = "Falta el concepto.";
  if (Object.keys(errores).length > 0) return { datos: null, errores };
  return { datos: { ...comunes(valores), concepto }, errores: null };
}

export function validarPago(
  valores: ValoresEgreso,
): Validado<Comunes & { empleadoId: string; tipo: TipoPago }> {
  const errores = erroresComunes(valores);
  if (!esUuid(valores.empleado)) errores.empleado = "Elegí el empleado.";
  if (!Object.hasOwn(TIPOS_PAGO, valores.tipo)) errores.tipo = "Elegí el tipo de pago.";
  if (Object.keys(errores).length > 0) return { datos: null, errores };
  return {
    datos: {
      ...comunes(valores),
      empleadoId: valores.empleado,
      tipo: valores.tipo as TipoPago,
    },
    errores: null,
  };
}
