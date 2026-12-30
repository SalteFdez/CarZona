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
const TELEFONOS = ["1199001201", "1199001202"];
const PATENTE = "ZZ812GH";

afterEach(async () => {
  const { error: errorClientes } = await supabase
    .from("clientes")
    .delete()
    .in("telefono", TELEFONOS);
  const { error: errorVehiculos } = await supabase
    .from("vehiculos")
    .delete()
    .eq("patente", PATENTE);
  if (errorClientes || errorVehiculos) {
    throw errorClientes ?? errorVehiculos;
  }
});

function formulario(telefono: string, patente: string): FormData {
  const formData = new FormData();
  formData.set("nombre", `Cliente ${telefono}`);
  formData.set("telefono", telefono);
  formData.set("patente", patente);
  formData.set("marca", "Ford");
  formData.set("modelo", "Fiesta");
  formData.set("consentimiento", "on");
  return formData;
}

describe("patente normalizada", () => {
  it("guarda la patente en mayúsculas, sin espacios ni guiones", async () => {
    const estado = await registrarDesdeFormulario(
      ESTADO_INICIAL,
      formulario(TELEFONOS[0], "zz 812 gh"),
    );

    expect(estado.confirmacion?.vehiculo.patente).toBe(PATENTE);
  });

  it("trata 'zz 812 gh' y 'ZZ-812-GH' como la misma patente", async () => {
    await registrarDesdeFormulario(
      ESTADO_INICIAL,
      formulario(TELEFONOS[0], "zz 812 gh"),
    );
    const segunda = await registrarDesdeFormulario(
      ESTADO_INICIAL,
      formulario(TELEFONOS[1], "ZZ-812-GH"),
    );

    expect(segunda.errores.patente).toBeTruthy();
  });

  it("una patente con solo guiones o espacios cuenta como faltante", async () => {
    const estado = await registrarDesdeFormulario(
      ESTADO_INICIAL,
      formulario(TELEFONOS[0], "- -"),
    );

    expect(estado.errores.patente).toBeTruthy();
    expect(estado.confirmacion).toBeNull();
  });
});
