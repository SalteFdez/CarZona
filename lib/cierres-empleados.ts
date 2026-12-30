import type { Periodo } from "./periodos";
import { supabase } from "./supabase";

export type CierreEmpleado = {
  id: string;
  nombre: string;
  pagado: number;
  facturado: number;
  servis: number;
  diferencia: number;
};

export async function cierreEmpleados(periodo: Periodo): Promise<CierreEmpleado[]> {
  const { data, error } = await supabase.rpc("totales_por_empleado", {
    p_desde: periodo.desde,
    p_hasta: periodo.hasta,
  });
  if (error) throw new Error(error.message);
  return (data as Record<string, unknown>[]).map((fila) => ({
    id: fila.empleado_id as string,
    nombre: fila.activo ? (fila.nombre as string) : `${fila.nombre} (sin acceso)`,
    pagado: Number(fila.pagado),
    facturado: Number(fila.facturado),
    servis: Number(fila.servis),
    diferencia: Number(fila.diferencia),
  }));
}
