import { esUuid } from "./busqueda";
import { supabase } from "./supabase";

export type EstadoServis = "en_curso" | "terminado" | "entregado";

export type ResumenServis = {
  id: string;
  estado: EstadoServis;
  clienteId: string;
  clienteNombre: string;
  clienteTelefono: string;
  patente: string;
  marca: string;
  modelo: string;
  mecanicoNombre: string;
  ingresadoEl: string;
  listoEstimado: string;
  total: number;
  items: number;
  pendientes: number;
};

export type ItemServis = {
  id: string;
  tipo: "mantenimiento" | "filtro";
  descripcion: string;
  cantidad: number;
  precioUnitario: number;
  subtotal: number;
  hecho: boolean;
};

export type DetalleServis = ResumenServis & { detalle: ItemServis[] };

// Reglas del servis que rechaza la base (CZ1xx); el mensaje ya está escrito para mostrarse.
export class ServisRechazadoError extends Error {}

export function lanzarErrorServis(error: { code?: string; message: string }): never {
  if (error.code?.startsWith("CZ1")) throw new ServisRechazadoError(error.message);
  throw new Error(error.message);
}

export function aResumen(fila: Record<string, unknown>): ResumenServis {
  return {
    id: fila.id as string,
    estado: fila.estado as EstadoServis,
    clienteId: fila.cliente_id as string,
    clienteNombre: fila.cliente_nombre as string,
    clienteTelefono: fila.cliente_telefono as string,
    patente: fila.patente as string,
    marca: fila.marca as string,
    modelo: fila.modelo as string,
    mecanicoNombre: fila.mecanico_nombre as string,
    ingresadoEl: fila.ingresado_at as string,
    listoEstimado: fila.listo_estimado_at as string,
    total: Number(fila.total),
    items: Number(fila.items),
    pendientes: Number(fila.pendientes),
  };
}

export async function ingresarServis(datos: {
  clienteId: string;
  vehiculoId: string;
  presupuestoId: string | null;
  mecanicoId: string;
  listoEstimado: Date;
  creadoPor: string | null;
}): Promise<string> {
  const { data, error } = await supabase.rpc("ingresar_servis", {
    p_cliente_id: datos.clienteId,
    p_vehiculo_id: datos.vehiculoId,
    p_presupuesto_id: datos.presupuestoId,
    p_mecanico_id: datos.mecanicoId,
    p_listo_estimado_at: datos.listoEstimado.toISOString(),
    p_creado_por: datos.creadoPor,
  });
  if (error) lanzarErrorServis(error);
  return data as string;
}

export async function obtenerServis(id: unknown): Promise<DetalleServis | null> {
  if (!esUuid(id)) return null;
  const [resumen, items] = await Promise.all([
    supabase.from("servis_resumen").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("servis_items")
      .select("id, tipo, descripcion, cantidad, precio_unitario, subtotal, hecho")
      .eq("servis_id", id)
      .order("orden"),
  ]);
  const error = resumen.error ?? items.error;
  if (error) throw new Error(error.message);
  if (!resumen.data) return null;
  return {
    ...aResumen(resumen.data),
    detalle: items.data!.map((item) => ({
      id: item.id,
      tipo: item.tipo,
      descripcion: item.descripcion,
      cantidad: Number(item.cantidad),
      precioUnitario: Number(item.precio_unitario),
      subtotal: Number(item.subtotal),
      hecho: item.hecho,
    })),
  };
}

export type PresupuestoDisponible = { id: string; creadoEl: string; total: number };

// Presupuestos de ese cliente y vehículo que todavía no se usaron en un servis.
export async function presupuestosDisponibles(
  clienteId: string,
  vehiculoId: string,
): Promise<PresupuestoDisponible[]> {
  const [presupuestos, usados] = await Promise.all([
    supabase
      .from("presupuestos_resumen")
      .select("id, created_at, total")
      .eq("cliente_id", clienteId)
      .eq("vehiculo_id", vehiculoId)
      .order("created_at", { ascending: false }),
    supabase
      .from("servis")
      .select("presupuesto_id")
      .eq("vehiculo_id", vehiculoId)
      .not("presupuesto_id", "is", null),
  ]);
  const error = presupuestos.error ?? usados.error;
  if (error) throw new Error(error.message);
  const ids = new Set(usados.data!.map((fila) => fila.presupuesto_id));
  return presupuestos
    .data!.filter((fila) => !ids.has(fila.id))
    .map((fila) => ({
      id: fila.id,
      creadoEl: fila.created_at,
      total: Number(fila.total),
    }));
}
