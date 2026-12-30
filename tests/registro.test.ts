import { createClient } from "@supabase/supabase-js";
import { afterAll, describe, expect, it } from "vitest";
import { registrarClienteYVehiculo } from "../lib/registro";

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
);

const creados: { clienteId: string; vehiculoId: string }[] = [];

afterAll(async () => {
  for (const { clienteId, vehiculoId } of creados) {
    await supabase.from("clientes").delete().eq("id", clienteId);
    await supabase.from("vehiculos").delete().eq("id", vehiculoId);
  }
});

describe("registrarClienteYVehiculo", () => {
  it("guarda cliente y vehículo y devuelve la confirmación con ambos", async () => {
    const confirmacion = await registrarClienteYVehiculo({
      nombre: "Cliente de prueba",
      telefono: "1100000000",
      patente: "ZZ901AA",
      marca: "Ford",
      modelo: "Fiesta",
      consentimiento: true,
    });
    creados.push({
      clienteId: confirmacion.cliente.id,
      vehiculoId: confirmacion.vehiculo.id,
    });

    expect(confirmacion.cliente.nombre).toBe("Cliente de prueba");
    expect(confirmacion.vehiculo.patente).toBe("ZZ901AA");

    const { data } = await supabase
      .from("clientes_vehiculos")
      .select("cliente_id, vehiculo_id")
      .eq("cliente_id", confirmacion.cliente.id)
      .eq("vehiculo_id", confirmacion.vehiculo.id);
    expect(data).toHaveLength(1);
  });

  it("guarda la fecha y hora del consentimiento", async () => {
    const antes = Date.now();
    const confirmacion = await registrarClienteYVehiculo({
      nombre: "Cliente con consentimiento",
      telefono: "1100000001",
      patente: "ZZ902BB",
      marca: "Fiat",
      modelo: "Uno",
      consentimiento: true,
    });
    const despues = Date.now();
    creados.push({
      clienteId: confirmacion.cliente.id,
      vehiculoId: confirmacion.vehiculo.id,
    });

    const { data, error } = await supabase
      .from("clientes")
      .select("consentimiento_at")
      .eq("id", confirmacion.cliente.id)
      .single();
    expect(error).toBeNull();

    const momento = Date.parse(data!.consentimiento_at);
    expect(momento).toBeGreaterThanOrEqual(antes - 1000);
    expect(momento).toBeLessThanOrEqual(despues + 1000);
  });
});
