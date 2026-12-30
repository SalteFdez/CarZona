import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it } from "vitest";
import { registrarClienteYVehiculo } from "../lib/registro";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
);

// Valores propios de este archivo: nadie los carga a mano, así que la limpieza solo toca estas filas.
const TELEFONO = "1199001001";
const PATENTE = "ZZ810CC";

afterEach(async () => {
  const { error: errorClientes } = await supabase
    .from("clientes")
    .delete()
    .eq("telefono", TELEFONO);
  const { error: errorVehiculos } = await supabase
    .from("vehiculos")
    .delete()
    .eq("patente", PATENTE);
  if (errorClientes || errorVehiculos) {
    throw errorClientes ?? errorVehiculos;
  }
});

describe("alta de cliente y vehículo en una sola transacción", () => {
  it("si falla el alta del vehículo, no queda ni el cliente, ni el vehículo, ni el vínculo", async () => {
    // Falla por una marca vacía (NULL), no por la patente repetida: el cliente ya se insertó dentro de la transacción.
    const datos = {
      nombre: "Cliente de atomicidad",
      telefono: TELEFONO,
      patente: PATENTE,
      marca: null as unknown as string,
      modelo: "Uno",
      consentimiento: true,
    };

    await expect(registrarClienteYVehiculo(datos)).rejects.toThrow();

    const { data: clientes, error: errorClientes } = await supabase
      .from("clientes")
      .select("id")
      .eq("telefono", TELEFONO);
    const { data: vehiculos, error: errorVehiculos } = await supabase
      .from("vehiculos")
      .select("id")
      .eq("patente", PATENTE);
    const { data: vinculos, error: errorVinculos } = await supabase
      .from("clientes_vehiculos")
      .select("cliente_id, clientes!inner(telefono)")
      .eq("clientes.telefono", TELEFONO);
    expect(errorClientes).toBeNull();
    expect(errorVehiculos).toBeNull();
    expect(errorVinculos).toBeNull();
    expect(clientes).toEqual([]);
    expect(vehiculos).toEqual([]);
    expect(vinculos).toEqual([]);
  });
});
