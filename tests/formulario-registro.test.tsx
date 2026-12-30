// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FormularioRegistro } from "../components/formulario-registro";
import { ESTADO_INICIAL } from "../lib/validacion";

afterEach(cleanup);

describe("FormularioRegistro", () => {
  it("envía los datos cargados con el consentimiento y muestra la confirmación", async () => {
    const accion = vi.fn(async (_previo: unknown, _formData: FormData) => ({
      ...ESTADO_INICIAL,
      confirmacion: {
        cliente: { id: "cliente-ficticio", nombre: "Juan Prueba" },
        vehiculo: { id: "vehiculo-ficticio", patente: "AB123CD" },
      },
    }));
    render(<FormularioRegistro accion={accion} />);

    fireEvent.change(screen.getByLabelText("Nombre"), {
      target: { value: "Juan Prueba" },
    });
    fireEvent.change(screen.getByLabelText("Teléfono"), {
      target: { value: "1100000000" },
    });
    fireEvent.change(screen.getByLabelText("Patente"), {
      target: { value: "AB123CD" },
    });
    fireEvent.change(screen.getByLabelText("Marca"), {
      target: { value: "Ford" },
    });
    fireEvent.change(screen.getByLabelText("Modelo"), {
      target: { value: "Fiesta" },
    });
    fireEvent.click(screen.getByLabelText(/consentimiento/));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Juan Prueba")).toBeTruthy();
    expect(screen.getByText("AB123CD")).toBeTruthy();

    expect(accion).toHaveBeenCalledTimes(1);
    const formData = accion.mock.calls[0][1] as FormData;
    expect(formData.get("nombre")).toBe("Juan Prueba");
    expect(formData.get("telefono")).toBe("1100000000");
    expect(formData.get("patente")).toBe("AB123CD");
    expect(formData.get("marca")).toBe("Ford");
    expect(formData.get("modelo")).toBe("Fiesta");
    expect(formData.get("consentimiento")).toBe("on");
  });

  it("muestra cada error junto a su campo y conserva los datos cargados, incluida la casilla", async () => {
    const accion = vi.fn(async (_previo: unknown, formData: FormData) => ({
      ...ESTADO_INICIAL,
      errores: { nombre: "Falta el nombre." },
      valores: {
        nombre: String(formData.get("nombre") ?? ""),
        telefono: String(formData.get("telefono") ?? ""),
        patente: String(formData.get("patente") ?? ""),
        marca: String(formData.get("marca") ?? ""),
        modelo: String(formData.get("modelo") ?? ""),
        consentimiento: formData.get("consentimiento") === "on",
        consentimientoWhatsapp: false,
      },
    }));
    render(<FormularioRegistro accion={accion} />);

    fireEvent.change(screen.getByLabelText("Teléfono"), {
      target: { value: "1100000000" },
    });
    fireEvent.change(screen.getByLabelText("Patente"), {
      target: { value: "AB123CD" },
    });
    fireEvent.change(screen.getByLabelText("Marca"), {
      target: { value: "Ford" },
    });
    fireEvent.change(screen.getByLabelText("Modelo"), {
      target: { value: "Fiesta" },
    });
    fireEvent.click(screen.getByLabelText(/consentimiento/));
    fireEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Falta el nombre.")).toBeTruthy();

    const nombre = screen.getByLabelText("Nombre") as HTMLInputElement;
    expect(nombre.getAttribute("aria-invalid")).toBe("true");
    const idError = nombre.getAttribute("aria-describedby");
    expect(idError).toBeTruthy();
    expect(document.getElementById(idError!)?.textContent).toBe(
      "Falta el nombre.",
    );

    expect(
      (screen.getByLabelText("Teléfono") as HTMLInputElement).value,
    ).toBe("1100000000");
    expect((screen.getByLabelText("Patente") as HTMLInputElement).value).toBe(
      "AB123CD",
    );
    expect((screen.getByLabelText("Marca") as HTMLInputElement).value).toBe(
      "Ford",
    );
    expect((screen.getByLabelText("Modelo") as HTMLInputElement).value).toBe(
      "Fiesta",
    );
    expect(
      (screen.getByLabelText(/consentimiento/) as HTMLInputElement).checked,
    ).toBe(true);
  });
});
