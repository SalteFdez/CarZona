import { createClient } from "@supabase/supabase-js";

export type DatosRegistro = {
  nombre: string;
  telefono: string;
  patente: string;
  marca: string;
  modelo: string;
  consentimiento: boolean;
};

export type Confirmacion = {
  cliente: { id: string; nombre: string };
  vehiculo: { id: string; patente: string };
};

// Lo lanza el servicio cuando la base rechaza la patente por su restricción única (23505).
export class PatenteRepetidaError extends Error {}

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
);

export async function registrarClienteYVehiculo(
  datos: DatosRegistro,
): Promise<Confirmacion> {
  const { data, error } = await supabase.rpc("registrar_cliente_y_vehiculo", {
    p_nombre: datos.nombre,
    p_telefono: datos.telefono,
    p_patente: datos.patente,
    p_marca: datos.marca,
    p_modelo: datos.modelo,
    p_consentimiento: datos.consentimiento,
  });
  if (error) {
    if (error.code === "23505") throw new PatenteRepetidaError(error.message);
    throw new Error(error.message);
  }
  return data as Confirmacion;
}
