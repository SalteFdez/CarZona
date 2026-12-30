import { esUuid } from "./busqueda";
import type { EstadoServis } from "./servis";
import { supabase } from "./supabase";

export type ServisExpediente = {
  id: string;
  estado: EstadoServis;
  ingresadoEl: string;
  mecanicoNombre: string;
  total: number;
  trabajos: { id: string; tipo: string; descripcion: string; hecho: boolean }[];
};

export type Expediente = {
  id: string;
  nombre: string;
  telefono: string;
  vehiculos: {
    id: string;
    patente: string;
    marca: string;
    modelo: string;
    servis: ServisExpediente[];
  }[];
};

// Los servis se filtran por cliente: si el vehículo es de varios, no se ven los que trajo otra persona.
export async function obtenerExpediente(id: unknown): Promise<Expediente | null> {
  if (!esUuid(id)) return null;
  const [cliente, servis] = await Promise.all([
    supabase
      .from("clientes")
      .select("id, nombre, telefono, vehiculos(id, patente, marca, modelo)")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("servis_resumen")
      .select("id, vehiculo_id, estado, ingresado_at, mecanico_nombre, total")
      .eq("cliente_id", id)
      .order("ingresado_at", { ascending: false }),
  ]);
  const error = cliente.error ?? servis.error;
  if (error) throw new Error(error.message);
  if (!cliente.data) return null;

  const trabajos = await supabase
    .from("servis_items")
    .select("id, servis_id, tipo, descripcion, hecho, servis!inner(cliente_id)")
    .eq("servis.cliente_id", id)
    .order("orden");
  if (trabajos.error) throw new Error(trabajos.error.message);

  return {
    id: cliente.data.id,
    nombre: cliente.data.nombre,
    telefono: cliente.data.telefono,
    vehiculos: cliente.data.vehiculos
      .toSorted((a, b) => a.patente.localeCompare(b.patente))
      .map((vehiculo) => ({
        ...vehiculo,
        servis: servis
          .data!.filter((s) => s.vehiculo_id === vehiculo.id)
          .map((s) => ({
            id: s.id,
            estado: s.estado,
            ingresadoEl: s.ingresado_at,
            mecanicoNombre: s.mecanico_nombre,
            total: Number(s.total),
            trabajos: trabajos
              .data.filter((t) => t.servis_id === s.id)
              .map(({ id, tipo, descripcion, hecho }) => ({
                id,
                tipo,
                descripcion,
                hecho,
              })),
          })),
      })),
  };
}
