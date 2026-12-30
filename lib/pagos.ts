import type { Medio } from "./medios";
import { lanzarErrorServis } from "./servis";
import { supabase } from "./supabase";

export type Pago = { monto: number; medio: Medio; cobradoEl: string };

export async function cobrarYEntregar(datos: {
  servisId: string;
  total: string;
  medio: Medio;
  cobradoPor: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc("cobrar_y_entregar", {
    p_servis_id: datos.servisId,
    p_total: datos.total,
    p_medio: datos.medio,
    p_cobrado_por: datos.cobradoPor,
  });
  if (error) lanzarErrorServis(error);
}

export async function obtenerPago(servisId: string): Promise<Pago | null> {
  const { data, error } = await supabase
    .from("pagos")
    .select("monto, medio, created_at")
    .eq("servis_id", servisId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  return {
    monto: Number(data.monto),
    medio: data.medio as Medio,
    cobradoEl: data.created_at,
  };
}
