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
const TELEFONO = "1199000900";
const PATENTE = "ZZ900AA";

async function borrarFilasDePrueba(): Promise<void> {
  const { error: errorClientes } = await supabase
    .from("clientes")
    .delete()
    .eq("telefono", TELEFONO);
  const { error: errorVehiculos } = await supabase
    .from("vehiculos")
    .delete()
    .eq("patente", PATENTE);
  expect(errorClientes).toBeNull();
  expect(errorVehiculos).toBeNull();
}

afterEach(borrarFilasDePrueba);

const completos = {
  nombre: "Cliente de validación",
  telefono: TELEFONO,
  patente: PATENTE,
  marca: "Ford",
  modelo: "Fiesta",
  consentimiento: "on",
};

function formulario(cambios: Record<string, string>): FormData {
  const formData = new FormData();
  for (const [campo, valor] of Object.entries({ ...completos, ...cambios })) {
    formData.set(campo, valor);
  }
  return formData;
}

describe("validación del registro en el servidor", () => {
  it.each([
    ["nombre", ""],
    ["nombre", "   "],
    ["telefono", ""],
    ["telefono", "   "],
    ["patente", ""],
    ["patente", "   "],
    ["marca", ""],
    ["marca", "   "],
    ["modelo", ""],
    ["modelo", "   "],
  ])("indica que falta el dato %s cuando viene %j", async (campo, valor) => {
    const estado = await registrarDesdeFormulario(
      ESTADO_INICIAL,
      formulario({ [campo]: valor }),
    );

    expect(estado.errores[campo as keyof typeof estado.errores]).toBeTruthy();
  });

  it("indica todos los datos obligatorios que faltan, juntos", async () => {
    const estado = await registrarDesdeFormulario(
      ESTADO_INICIAL,
      formulario({
        nombre: "",
        telefono: "   ",
        patente: "",
        marca: "  ",
        modelo: "",
      }),
    );

    expect(Object.keys(estado.errores).sort()).toEqual([
      "marca",
      "modelo",
      "nombre",
      "patente",
      "telefono",
    ]);
  });

  it("indica que falta el consentimiento cuando la casilla no está marcada", async () => {
    // Un navegador no envía la casilla si no está marcada: se quita del FormData.
    const formData = formulario({});
    formData.delete("consentimiento");

    const estado = await registrarDesdeFormulario(ESTADO_INICIAL, formData);

    expect(estado.errores.consentimiento).toBeTruthy();
  });

  it.each([
    ["falta el nombre", { nombre: "" }, false],
    ["falta el consentimiento", {}, true],
  ])("no registra nada cuando %s", async (_descripcion, cambios, sinConsentimiento) => {
    const formData = formulario(cambios);
    if (sinConsentimiento) formData.delete("consentimiento");

    await registrarDesdeFormulario(ESTADO_INICIAL, formData);

    // Teléfono y patente siguen cargados: si algo se guardó, aparece con estos valores.
    const { data: clientes, error: errorClientes } = await supabase
      .from("clientes")
      .select("id")
      .eq("telefono", TELEFONO);
    const { data: vehiculos, error: errorVehiculos } = await supabase
      .from("vehiculos")
      .select("id")
      .eq("patente", PATENTE);
    expect(errorClientes).toBeNull();
    expect(errorVehiculos).toBeNull();
    expect(clientes).toEqual([]);
    expect(vehiculos).toEqual([]);
  });
});
