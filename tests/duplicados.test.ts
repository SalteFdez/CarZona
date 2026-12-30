import { createClient } from "@supabase/supabase-js";
import { afterEach, describe, expect, it, vi } from "vitest";
import { registrarDesdeFormulario } from "../app/actions";
import { ESTADO_INICIAL } from "../lib/validacion";

vi.mock("../lib/sesion", () => ({
  exigirEmpleado: async () => ({
    empleadoId: "00000000-0000-0000-0000-000000000000",
    nombre: "Empleado de prueba",
    rol: "empleado",
  }),
}));

const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
);

// Valores propios de este archivo: nadie los carga a mano, así que la limpieza solo toca estas filas.
const TELEFONOS = ["1199000801", "1199000802"];
const PATENTE = "ZZ801AA";

async function borrarFilasDePrueba(): Promise<void> {
  const { error: errorClientes } = await supabase
    .from("clientes")
    .delete()
    .in("telefono", TELEFONOS);
  const { error: errorVehiculos } = await supabase
    .from("vehiculos")
    .delete()
    .eq("patente", PATENTE);
  expect(errorClientes).toBeNull();
  expect(errorVehiculos).toBeNull();
}

afterEach(borrarFilasDePrueba);

function formulario(telefono: string): FormData {
  const formData = new FormData();
  formData.set("nombre", `Cliente ${telefono}`);
  formData.set("telefono", telefono);
  formData.set("patente", PATENTE);
  formData.set("marca", "Ford");
  formData.set("modelo", "Fiesta");
  formData.set("consentimiento", "on");
  return formData;
}

describe("patente repetida", () => {
  it("con dos altas simultáneas de la misma patente, guarda una sola y no deja clientes sueltos", async () => {
    const [primera, segunda] = await Promise.all([
      registrarDesdeFormulario(ESTADO_INICIAL, formulario(TELEFONOS[0])),
      registrarDesdeFormulario(ESTADO_INICIAL, formulario(TELEFONOS[1])),
    ]);

    const estados = [primera, segunda];
    const guardados = estados.filter((estado) => estado.confirmacion);
    const repetidos = estados.filter((estado) => estado.errores.patente);
    expect(guardados).toHaveLength(1);
    expect(repetidos).toHaveLength(1);

    const { data: vehiculos } = await supabase
      .from("vehiculos")
      .select("id")
      .eq("patente", PATENTE);
    const { data: clientes } = await supabase
      .from("clientes")
      .select("id")
      .in("telefono", TELEFONOS);
    expect(vehiculos).toHaveLength(1);
    expect(clientes).toHaveLength(1);
  });
});
