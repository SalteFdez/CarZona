import { hoyEnArgentina } from "./dias";
import type { Medio } from "./medios";
import { supabase } from "./supabase";

export type PorMedio = Record<Medio, number>;

export type Totales = {
  entradasPorMedio: PorMedio;
  salidasPorMedio: PorMedio;
  servis: number;
  ventas: number;
  gastos: number;
  pagos: number;
  entradas: number;
  salidas: number;
  resultado: number;
};

export type Cierre = {
  saldoInicial: number;
  entradasPorMedio: PorMedio;
  salidasPorMedio: PorMedio;
  esperado: number;
  contado: number;
  diferencia: number;
  cerradoEl: string;
  cerradoPor: string | null;
};

export type Caja = {
  dia: string;
  totales: Totales;
  cierre: Cierre | null;
  // El día se cerró, pero después cambió algún movimiento.
  cambio: boolean;
  saldoSugerido: number | null;
};

export type DiaPendiente = { dia: string; motivo: "sin_cerrar" | "cambio" };

// Reglas que rechaza la base (CZ4xx); el mensaje ya está escrito para mostrarse.
export class CierreRechazadoError extends Error {}

function porMedio(fila: Record<string, unknown>, sentido: "entradas" | "salidas"): PorMedio {
  return {
    efectivo: Number(fila[`${sentido}_efectivo`]),
    transferencia: Number(fila[`${sentido}_transferencia`]),
    tarjeta: Number(fila[`${sentido}_tarjeta`]),
  };
}

export async function totalesDe(desde: string, hasta: string): Promise<Totales> {
  const { data, error } = await supabase
    .rpc("totales_caja", { p_desde: desde, p_hasta: hasta })
    .single();
  if (error) throw new Error(error.message);
  const fila = data as Record<string, unknown>;
  return {
    entradasPorMedio: porMedio(fila, "entradas"),
    salidasPorMedio: porMedio(fila, "salidas"),
    servis: Number(fila.servis),
    ventas: Number(fila.ventas),
    gastos: Number(fila.gastos),
    pagos: Number(fila.pagos),
    entradas: Number(fila.entradas),
    salidas: Number(fila.salidas),
    resultado: Number(fila.resultado),
  };
}

export async function obtenerCaja(dia: string): Promise<Caja> {
  const [totales, cierre, anterior, pendiente] = await Promise.all([
    totalesDe(dia, dia),
    supabase.from("cierres_caja").select("*, empleados(nombre)").eq("dia", dia).maybeSingle(),
    supabase
      .from("cierres_caja")
      .select("contado")
      .lt("dia", dia)
      .order("dia", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from("cierres_pendientes").select("motivo").eq("dia", dia).maybeSingle(),
  ]);
  const error = cierre.error ?? anterior.error ?? pendiente.error;
  if (error) throw new Error(error.message);
  const fila = cierre.data;
  return {
    dia,
    totales,
    cierre: fila && {
      saldoInicial: Number(fila.saldo_inicial),
      entradasPorMedio: porMedio(fila, "entradas"),
      salidasPorMedio: porMedio(fila, "salidas"),
      esperado: Number(fila.efectivo_esperado),
      contado: Number(fila.contado),
      diferencia: Number(fila.diferencia),
      cerradoEl: fila.cerrado_at,
      cerradoPor: fila.empleados?.nombre ?? null,
    },
    cambio: pendiente.data?.motivo === "cambio",
    saldoSugerido: anterior.data && Number(anterior.data.contado),
  };
}

export async function cerrarCaja(datos: {
  dia: string;
  saldoInicial: string;
  contado: string;
  cerradoPor: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc("cerrar_caja", {
    p_dia: datos.dia,
    p_saldo_inicial: datos.saldoInicial,
    p_contado: datos.contado,
    p_cerrado_por: datos.cerradoPor,
  });
  if (!error) return;
  if (error.code?.startsWith("CZ4")) throw new CierreRechazadoError(error.message);
  throw new Error(error.message);
}

// Hoy no cuenta como pendiente: el día todavía no terminó.
export async function diasPendientes(
  desde = "2020-01-01",
  hasta = hoyEnArgentina(),
): Promise<DiaPendiente[]> {
  const { data, error } = await supabase
    .from("cierres_pendientes")
    .select("dia, motivo")
    .gte("dia", desde)
    .lte("dia", hasta)
    .lt("dia", hoyEnArgentina())
    .order("dia", { ascending: false });
  if (error) throw new Error(error.message);
  return data as DiaPendiente[];
}
