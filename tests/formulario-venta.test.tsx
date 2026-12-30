// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FormularioVenta } from "../components/formulario-venta";
import type { EstadoVenta } from "../lib/venta-formulario";

afterEach(cleanup);

describe("FormularioVenta", () => {
  it("con un error conserva los ítems y el medio elegido, también al reintentar", async () => {
    const accion = vi.fn(
      async (_p: EstadoVenta, datos: FormData): Promise<EstadoVenta> => ({
        error: `Intento ${accion.mock.calls.length}`,
        errorMedio: null,
        erroresItems: {},
        medio: String(datos.get("medio")),
      }),
    );
    render(<FormularioVenta accion={accion} claveEnvio="clave-1" />);
    fireEvent.change(screen.getByLabelText("Descripción"), { target: { value: "Aceite" } });
    fireEvent.change(screen.getByLabelText("Medio de pago"), { target: { value: "tarjeta" } });

    for (const intento of ["Intento 1", "Intento 2"]) {
      fireEvent.click(screen.getByRole("button", { name: "Cobrar" }));
      expect(await screen.findByText(intento)).toBeTruthy();
      expect((screen.getByLabelText("Descripción") as HTMLInputElement).value).toBe("Aceite");
      expect((screen.getByLabelText("Medio de pago") as HTMLSelectElement).value).toBe("tarjeta");
    }
    expect(accion.mock.calls.map(([, datos]) => datos.get("clave_envio"))).toEqual(["clave-1", "clave-1"]);
    expect(accion.mock.calls[1][1].get("medio")).toBe("tarjeta");
  });
});
