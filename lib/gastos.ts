import { limitesDelMes } from "./dias";
import type { TipoPago } from "./gasto-formulario";
import type { Medio } from "./medios";
import { supabase } from "./supabase";
import { esUuid } from "./uuid";

export type Origen = "gasto" | "pago";

export type Egreso = {
  origen: Origen;
  id: string;
  fecha: string;
  concepto: string | null;
  tipo: TipoPago | null;
  empleadoNombre: string | null;
  monto: number;
  medio: Medio;
  anulado: boolean;
};

export type EgresosDelMes = {
  egresos: Egreso[];
  gastos: number;
  pagos: number;
  total: number;
};

// Reglas que rechaza la base (CZ3xx); el mensaje ya está escrito para mostrarse.
export class EgresoRechazadoError extends Error {}

type Comunes = {
  claveEnvio: string;
  fecha: string;
  monto: string;
  medio: Medio;
  cargadoPor: string | null;
};

async function registrar(
  funcion: string,
  parametros: Record<string, unknown>,
): Promise<string> {
  const { data, error } = await supabase.rpc(funcion, parametros);
  if (error) {
    if (error.code?.startsWith("CZ3")) throw new EgresoRechazadoError(error.message);
    throw new Error(error.message);
  }
  return data as string;
}

export function registrarGasto(datos: Comunes & { concepto: string }) {
  return registrar("registrar_gasto", {
    p_clave: datos.claveEnvio,
    p_fecha: datos.fecha,
    p_concepto: datos.concepto,
    p_monto: datos.monto,
    p_medio: datos.medio,
    p_cargado_por: datos.cargadoPor,
  });
}

export function registrarPago(
  datos: Comunes & { empleadoId: string; tipo: TipoPago },
) {
  return registrar("registrar_pago_empleado", {
    p_clave: datos.claveEnvio,
    p_empleado_id: datos.empleadoId,
    p_tipo: datos.tipo,
    p_fecha: datos.fecha,
    p_monto: datos.monto,
    p_medio: datos.medio,
    p_cargado_por: datos.cargadoPor,
  });
}

// Anular dos veces no cambia nada: queda la primera anulación.
export async function anularEgreso(
  origen: Origen,
  id: string,
  anuladoPor: string | null,
): Promise<void> {
  if (!esUuid(id)) return;
  const { error } = await supabase
    .from(origen === "gasto" ? "gastos" : "pagos_empleados")
    .update({ anulado_at: new Date().toISOString(), anulado_por: anuladoPor })
    .eq("id", id)
    .is("anulado_at", null);
  if (error) throw new Error(error.message);
}

export async function egresosDelMes(mes: string): Promise<EgresosDelMes> {
  const { desde, hasta } = limitesDelMes(mes);
  const [lista, totales] = await Promise.all([
    supabase
      .from("egresos")
      .select("*")
      .gte("fecha", desde)
      .lte("fecha", hasta)
      .order("fecha", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase.rpc("totales_egresos", { p_desde: desde, p_hasta: hasta }).single(),
  ]);
  const error = lista.error ?? totales.error;
  if (error) throw new Error(error.message);
  const suma = totales.data as { gastos: number; pagos: number; total: number };
  return {
    egresos: lista.data!.map((fila) => ({
      origen: fila.origen,
      id: fila.id,
      fecha: fila.fecha,
      concepto: fila.concepto,
      tipo: fila.tipo,
      empleadoNombre: fila.empleado_nombre,
      monto: Number(fila.monto),
      medio: fila.medio,
      anulado: fila.anulado_at !== null,
    })),
    gastos: Number(suma.gastos),
    pagos: Number(suma.pagos),
    total: Number(suma.total),
  };
}
