import type { ErroresItem, ItemPresupuesto } from "./presupuesto-formulario";
import { aResumen, lanzarErrorServis, type ResumenServis } from "./servis";
import { supabase } from "./supabase";

export type EstadoItem = {
  error: string | null;
  errores: ErroresItem;
  valores: { tipo: string; descripcion: string; cantidad: string; precio: string };
};

async function ejecutar(funcion: string, parametros: object): Promise<void> {
  const { error } = await supabase.rpc(funcion, parametros);
  if (error) lanzarErrorServis(error);
}

export const agregarItem = (
  servisId: string,
  tipo: "mantenimiento" | "filtro",
  item: ItemPresupuesto,
) =>
  ejecutar("agregar_item_servis", {
    p_servis_id: servisId,
    p_tipo: tipo,
    p_descripcion: item.descripcion,
    p_cantidad: item.cantidad,
    p_precio_unitario: item.precio_unitario,
  });

export const marcarItem = (servisId: string, itemId: string, hecho: boolean) =>
  ejecutar("marcar_item_servis", {
    p_servis_id: servisId,
    p_item_id: itemId,
    p_hecho: hecho,
  });

export const quitarItem = (servisId: string, itemId: string) =>
  ejecutar("quitar_item_servis", { p_servis_id: servisId, p_item_id: itemId });

export const terminarServis = (servisId: string) =>
  ejecutar("terminar_servis", { p_servis_id: servisId });

export const reabrirServis = (servisId: string) =>
  ejecutar("reabrir_servis", { p_servis_id: servisId });

// Los que están en el taller: primero los que hay que entregar antes.
export async function listarServisEnTaller(): Promise<ResumenServis[]> {
  const { data, error } = await supabase
    .from("servis_resumen")
    .select("*")
    .neq("estado", "entregado")
    .order("listo_estimado_at");
  if (error) throw new Error(error.message);
  return data.map(aResumen);
}
