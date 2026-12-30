import { diasPendientes, totalesDe, type Totales } from "./caja";
import type { Periodo } from "./periodos";

export type CierreTaller = {
  totales: Totales;
  // Días ya terminados con movimientos y sin cierre de caja, y cerrados que después cambiaron.
  sinCerrar: number;
  cambiados: number;
};

// Sale de los movimientos, no de los cierres guardados: por eso cuenta también los días sin cerrar.
export async function cierreTaller(periodo: Periodo): Promise<CierreTaller> {
  const [totales, pendientes] = await Promise.all([
    totalesDe(periodo.desde, periodo.hasta),
    diasPendientes(periodo.desde, periodo.hasta),
  ]);
  const sinCerrar = pendientes.filter((p) => p.motivo === "sin_cerrar").length;
  return { totales, sinCerrar, cambiados: pendientes.length - sinCerrar };
}

// Avisos para la pantalla y el PDF.
export function avisosDeCaja({ sinCerrar, cambiados }: CierreTaller): string[] {
  const dias = (n: number) => (n === 1 ? "1 día" : `${n} días`);
  return [
    ...(sinCerrar > 0 ? [`${dias(sinCerrar)} con movimientos sin cierre de caja.`] : []),
    ...(cambiados > 0 ? [`${dias(cambiados)} con cambios después del cierre de caja.`] : []),
  ];
}
