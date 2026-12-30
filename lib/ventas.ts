import type { Medio } from "./medios";
import type { ItemPresupuesto } from "./presupuesto-formulario";
import { supabase } from "./supabase";
import { esUuid } from "./uuid";

export type ResumenVenta = {
  id: string;
  creadaEl: string;
  medio: Medio;
  vendedorNombre: string | null;
  productos: string;
  total: number;
};

export type DetalleVenta = ResumenVenta & {
  items: {
    id: string;
    descripcion: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
  }[];
};

// Reglas de la venta que rechaza la base (CZ2xx); el mensaje ya está escrito para mostrarse.
export class VentaRechazadaError extends Error {}

function aResumen(fila: Record<string, unknown>): ResumenVenta {
  return {
    id: fila.id as string,
    creadaEl: fila.created_at as string,
    medio: fila.medio as Medio,
    vendedorNombre: fila.vendedor_nombre as string | null,
    productos: fila.productos as string,
    total: Number(fila.total),
  };
}

export async function registrarVenta(datos: {
  clave: string;
  vendidoPor: string | null;
  medio: Medio;
  items: ItemPresupuesto[];
}): Promise<string> {
  const { data, error } = await supabase.rpc("registrar_venta", {
    p_clave: datos.clave,
    p_vendido_por: datos.vendidoPor,
    p_medio: datos.medio,
    p_items: datos.items,
  });
  if (error) {
    if (error.code?.startsWith("CZ2")) throw new VentaRechazadaError(error.message);
    throw new Error(error.message);
  }
  return data as string;
}

export async function listarVentas(): Promise<ResumenVenta[]> {
  const { data, error } = await supabase
    .from("ventas_resumen")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return data.map(aResumen);
}

export async function obtenerVenta(id: unknown): Promise<DetalleVenta | null> {
  if (!esUuid(id)) return null;
  const [resumen, items] = await Promise.all([
    supabase.from("ventas_resumen").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("venta_items")
      .select("id, descripcion, cantidad, precio_unitario, subtotal")
      .eq("venta_id", id)
      .order("orden"),
  ]);
  const error = resumen.error ?? items.error;
  if (error) throw new Error(error.message);
  if (!resumen.data) return null;
  return {
    ...aResumen(resumen.data),
    items: items.data!.map((item) => ({
      id: item.id,
      descripcion: item.descripcion,
      cantidad: Number(item.cantidad),
      precioUnitario: Number(item.precio_unitario),
      subtotal: Number(item.subtotal),
    })),
  };
}
