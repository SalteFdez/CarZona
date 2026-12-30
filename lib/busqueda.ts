import { supabase } from "./supabase";

export type VehiculoEncontrado = {
  clienteId: string;
  clienteNombre: string;
  clienteTelefono: string;
  vehiculoId: string;
  patente: string;
  marca: string;
  modelo: string;
};

export function esUuid(valor: unknown): valor is string {
  return (
    typeof valor === "string" &&
    /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(valor)
  );
}

// Busca por patente o nombre del cliente. Un vehículo con dos clientes aparece una vez por cada uno.
export async function buscarVehiculos(
  texto: string,
): Promise<VehiculoEncontrado[]> {
  if (texto.trim() === "") return [];
  const { data, error } = await supabase.rpc("buscar_vehiculos", {
    p_texto: texto,
  });
  if (error) throw new Error(error.message);
  return (data as Record<string, string>[]).map((fila) => ({
    clienteId: fila.cliente_id,
    clienteNombre: fila.cliente_nombre,
    clienteTelefono: fila.cliente_telefono,
    vehiculoId: fila.vehiculo_id,
    patente: fila.patente,
    marca: fila.marca,
    modelo: fila.modelo,
  }));
}

// Devuelve el par solo si el vehículo está vinculado a ese cliente.
export async function obtenerVehiculoDeCliente(
  clienteId: unknown,
  vehiculoId: unknown,
): Promise<VehiculoEncontrado | null> {
  if (!esUuid(clienteId) || !esUuid(vehiculoId)) return null;
  const { data, error } = await supabase
    .from("clientes_vehiculos")
    .select("clientes!inner(nombre, telefono), vehiculos!inner(patente, marca, modelo)")
    .eq("cliente_id", clienteId)
    .eq("vehiculo_id", vehiculoId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const { clientes, vehiculos } = data as unknown as {
    clientes: { nombre: string; telefono: string };
    vehiculos: { patente: string; marca: string; modelo: string };
  };
  return {
    clienteId,
    clienteNombre: clientes.nombre,
    clienteTelefono: clientes.telefono,
    vehiculoId,
    ...vehiculos,
  };
}
