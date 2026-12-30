import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { registrarClienteYVehiculo } from "../lib/registro";

const servidor = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
);
const publica = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_PUBLISHABLE_KEY!,
);

// Valores propios de este archivo: nadie los carga a mano, así que la limpieza solo toca estas filas.
const TELEFONOS = ["1199001101", "1199001102", "1199001103"];
const PATENTES = ["ZZ811DD", "ZZ811EE", "ZZ811FF", "ZZ811GG"];
const NOMBRE_DUENO = "Dueño de seguridad";

async function borrarFilasDePrueba(): Promise<void> {
  const { error: errorClientes } = await servidor
    .from("clientes")
    .delete()
    .in("telefono", TELEFONOS);
  const { error: errorVehiculos } = await servidor
    .from("vehiculos")
    .delete()
    .in("patente", PATENTES);
  if (errorClientes || errorVehiculos) {
    throw errorClientes ?? errorVehiculos;
  }
}

// Fila existente del dueño (cliente + vehículo) y un vehículo suelto para probar vínculos.
beforeEach(async () => {
  await borrarFilasDePrueba();
  await registrarClienteYVehiculo({
    nombre: NOMBRE_DUENO,
    telefono: TELEFONOS[0],
    patente: PATENTES[0],
    marca: "Ford",
    modelo: "Fiesta",
    consentimiento: true,
  });
  const { error } = await servidor
    .from("vehiculos")
    .insert({ patente: PATENTES[3], marca: "Fiat", modelo: "Uno" });
  if (error) throw error;
});

afterEach(borrarFilasDePrueba);

// Lo que el servidor ve de las filas de prueba, para comparar antes y después.
async function estadoServidor() {
  const { data: clientes, error: e1 } = await servidor
    .from("clientes")
    .select("id, nombre, telefono")
    .in("telefono", TELEFONOS);
  const { data: vehiculos, error: e2 } = await servidor
    .from("vehiculos")
    .select("id, patente, marca, modelo")
    .in("patente", PATENTES);
  const { data: vinculos, error: e3 } = await servidor
    .from("clientes_vehiculos")
    .select("cliente_id, vehiculo_id, clientes!inner(telefono)")
    .in("clientes.telefono", TELEFONOS);
  if (e1 || e2 || e3) throw e1 ?? e2 ?? e3;
  return { clientes, vehiculos, vinculos };
}

describe("clave pública", () => {
  it.each(["clientes", "vehiculos", "clientes_vehiculos"])(
    "no puede leer filas de %s",
    async (tabla) => {
      const { data, error } = await publica.from(tabla).select("*");

      // Con RLS y sin permisos, la lectura puede devolver error o una lista vacía.
      expect(error ? [] : data).toEqual([]);
    },
  );

  it("no puede insertar, modificar ni borrar en clientes", async () => {
    const antes = await estadoServidor();
    expect(antes.clientes).toHaveLength(1);

    await publica.from("clientes").insert({
      nombre: "Insertado con clave pública",
      telefono: TELEFONOS[1],
    });
    await publica
      .from("clientes")
      .update({ nombre: "Modificado con clave pública" })
      .eq("telefono", TELEFONOS[0]);
    await publica.from("clientes").delete().eq("telefono", TELEFONOS[0]);

    expect(await estadoServidor()).toEqual(antes);
  });

  it("no puede insertar, modificar ni borrar en vehiculos", async () => {
    const antes = await estadoServidor();
    expect(antes.vehiculos).toHaveLength(2);

    await publica.from("vehiculos").insert({
      patente: PATENTES[1],
      marca: "Fiat",
      modelo: "Palio",
    });
    await publica
      .from("vehiculos")
      .update({ marca: "Modificada con clave pública" })
      .eq("patente", PATENTES[0]);
    await publica.from("vehiculos").delete().eq("patente", PATENTES[0]);

    expect(await estadoServidor()).toEqual(antes);
  });

  it("no puede insertar, modificar ni borrar en clientes_vehiculos", async () => {
    const antes = await estadoServidor();
    expect(antes.vinculos).toHaveLength(1);
    const idVehiculoSuelto = antes.vehiculos!.find(
      (v) => v.patente === PATENTES[3],
    )!.id;
    const idDueno = antes.clientes![0].id;

    await publica.from("clientes_vehiculos").insert({
      cliente_id: idDueno,
      vehiculo_id: idVehiculoSuelto,
    });
    await publica
      .from("clientes_vehiculos")
      .update({ vehiculo_id: idVehiculoSuelto })
      .eq("cliente_id", idDueno);
    await publica
      .from("clientes_vehiculos")
      .delete()
      .eq("cliente_id", idDueno);

    expect(await estadoServidor()).toEqual(antes);
  });

  it("no puede ejecutar registrar_cliente_y_vehiculo", async () => {
    const { error } = await publica.rpc("registrar_cliente_y_vehiculo", {
      p_nombre: "Registro con clave pública",
      p_telefono: TELEFONOS[2],
      p_patente: PATENTES[2],
      p_marca: "Fiat",
      p_modelo: "Uno",
      p_consentimiento: true,
    });
    expect(error).not.toBeNull();

    const { data } = await servidor
      .from("clientes")
      .select("id")
      .eq("telefono", TELEFONOS[2]);
    expect(data).toEqual([]);
  });
});
