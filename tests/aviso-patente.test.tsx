// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { registrarDesdeFormulario } from "../app/actions";
import { FormularioRegistro } from "../components/formulario-registro";
import { registrarClienteYVehiculo } from "../lib/registro";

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
const TELEFONOS = ["1199000901", "1199000902"];
const PATENTE = "ZZ802BB";
const NOMBRE_DUENO = "Dueño de prueba";
const AVISO = "Ese vehículo ya está registrado.";

afterEach(async () => {
  cleanup();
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

describe("aviso de patente repetida", () => {
  it("avisa junto al campo Patente, sin datos del dueño, y conserva lo cargado", async () => {
    await registrarClienteYVehiculo({
      nombre: NOMBRE_DUENO,
      telefono: TELEFONOS[0],
      patente: PATENTE,
      marca: "Ford",
      modelo: "Fiesta",
      consentimiento: true,
    });

    render(<FormularioRegistro accion={registrarDesdeFormulario} />);
    fireEvent.change(screen.getByLabelText("Nombre"), {
      target: { value: "Otra persona de prueba" },
    });
    fireEvent.change(screen.getByLabelText("Teléfono"), {
      target: { value: TELEFONOS[1] },
    });
    fireEvent.change(screen.getByLabelText("Patente"), {
      target: { value: PATENTE },
    });
    fireEvent.change(screen.getByLabelText("Marca"), {
      target: { value: "Fiat" },
    });
    fireEvent.change(screen.getByLabelText("Modelo"), {
      target: { value: "Uno" },
    });
    fireEvent.click(screen.getByLabelText(/consentimiento/));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText(AVISO)).toBeTruthy();

    const patente = screen.getByLabelText("Patente") as HTMLInputElement;
    expect(patente.getAttribute("aria-invalid")).toBe("true");
    const idAviso = patente.getAttribute("aria-describedby");
    expect(document.getElementById(idAviso!)?.textContent).toBe(AVISO);

    expect(screen.queryByText(NOMBRE_DUENO)).toBeNull();
    expect(screen.queryByText(TELEFONOS[0])).toBeNull();

    expect((screen.getByLabelText("Nombre") as HTMLInputElement).value).toBe(
      "Otra persona de prueba",
    );
    expect(
      (screen.getByLabelText("Teléfono") as HTMLInputElement).value,
    ).toBe(TELEFONOS[1]);
    expect(patente.value).toBe(PATENTE);
    expect((screen.getByLabelText("Marca") as HTMLInputElement).value).toBe(
      "Fiat",
    );
    expect((screen.getByLabelText("Modelo") as HTMLInputElement).value).toBe(
      "Uno",
    );
    expect(
      (screen.getByLabelText(/consentimiento/) as HTMLInputElement).checked,
    ).toBe(true);
  });
});
