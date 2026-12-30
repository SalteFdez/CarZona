import { esUuid } from "./busqueda";
import type { ItemPresupuesto } from "./presupuesto-formulario";
import { supabase } from "./supabase";

export type ResumenPresupuesto = {
  id: string;
  creadoEl: string;
  clienteId: string;
  vehiculoId: string;
  clienteNombre: string;
  patente: string;
  marca: string;
  modelo: string;
  total: number;
};

export type DetallePresupuesto = ResumenPresupuesto & {
  items: {
    id: string;
    descripcion: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
  }[];
};

// La base lo rechaza cuando el vehículo no está vinculado al cliente (CZ001).
export class VehiculoAjenoError extends Error {}

const COLUMNAS = "id, created_at, cliente_id, vehiculo_id, cliente_nombre, patente, marca, modelo, total";

type FilaResumen = {
  id: string;
  created_at: string;
  cliente_id: string;
  vehiculo_id: string;
  cliente_nombre: string;
  patente: string;
  marca: string;
  modelo: string;
  total: number;
};

function aResumen(fila: FilaResumen): ResumenPresupuesto {
  return {
    id: fila.id,
    creadoEl: fila.created_at,
    clienteId: fila.cliente_id,
    vehiculoId: fila.vehiculo_id,
    clienteNombre: fila.cliente_nombre,
    patente: fila.patente,
    marca: fila.marca,
    modelo: fila.modelo,
    total: Number(fila.total),
  };
}

export async function crearPresupuesto(datos: {
  clienteId: string;
  vehiculoId: string;
  creadoPor: string | null;
  items: ItemPresupuesto[];
}): Promise<string> {
  const { data, error } = await supabase.rpc("crear_presupuesto", {
    p_cliente_id: datos.clienteId,
    p_vehiculo_id: datos.vehiculoId,
    p_creado_por: datos.creadoPor,
    p_items: datos.items,
  });
  if (error) {
    if (error.code === "CZ001") throw new VehiculoAjenoError(error.message);
    throw new Error(error.message);
  }
  return data as string;
}

export async function listarPresupuestos(): Promise<ResumenPresupuesto[]> {
  const { data, error } = await supabase
    .from("presupuestos_resumen")
    .select(COLUMNAS)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(error.message);
  return (data as FilaResumen[]).map(aResumen);
}

export async function obtenerPresupuesto(
  id: string,
): Promise<DetallePresupuesto | null> {
  if (!esUuid(id)) return null;
  const [resumen, items] = await Promise.all([
    supabase
      .from("presupuestos_resumen")
      .select(COLUMNAS)
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("presupuesto_items")
      .select("id, descripcion, cantidad, precio_unitario, subtotal")
      .eq("presupuesto_id", id)
      .order("orden"),
  ]);
  const error = resumen.error ?? items.error;
  if (error) throw new Error(error.message);
  if (!resumen.data) return null;
  return {
    ...aResumen(resumen.data as FilaResumen),
    items: items.data!.map((item) => ({
      id: item.id,
      descripcion: item.descripcion,
      cantidad: Number(item.cantidad),
      precioUnitario: Number(item.precio_unitario),
      subtotal: Number(item.subtotal),
    })),
  };
}
