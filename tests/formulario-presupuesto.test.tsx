// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FormularioPresupuesto } from "../components/formulario-presupuesto";
import type { EstadoPresupuesto } from "../lib/presupuesto-formulario";

afterEach(cleanup);

function cargar(etiqueta: string, posicion: number, valor: string) {
  fireEvent.change(screen.getAllByLabelText(etiqueta)[posicion], {
    target: { value: valor },
  });
}

const valor = (etiqueta: string, posicion: number) =>
  (screen.getAllByLabelText(etiqueta)[posicion] as HTMLInputElement).value;

const total = () =>
  document.querySelector("output")!.textContent!.replace(/\s/g, " ");

describe("FormularioPresupuesto", () => {
  it("actualiza el total al agregar, cambiar y quitar ítems", () => {
    render(
      <FormularioPresupuesto accion={vi.fn()} clienteId="c" vehiculoId="v" />,
    );
    cargar("Precio unitario", 0, "1.000,50");
    cargar("Cantidad", 0, "2");
    expect(total()).toBe("$ 2.001,00");

    fireEvent.click(screen.getByRole("button", { name: "Agregar ítem" }));
    cargar("Precio unitario", 1, "500");
    expect(total()).toBe("$ 2.501,00");

    fireEvent.click(screen.getByRole("button", { name: "Quitar ítem 1" }));
    expect(total()).toBe("$ 500,00");
  });

  it("muestra el error en su ítem, conserva lo cargado y lo sigue si se quita otra fila", async () => {
    const accion = vi.fn(
      async (_p: EstadoPresupuesto, datos: FormData): Promise<EstadoPresupuesto> => ({
        error: "Revisá los ítems marcados.",
        erroresItems: {
          [String(datos.getAll("clave")[1])]: { precio: "Ingresá un precio válido." },
        },
      }),
    );
    render(
      <FormularioPresupuesto accion={accion} clienteId="c" vehiculoId="v" />,
    );
    cargar("Descripción", 0, "Cambio de aceite");
    cargar("Precio unitario", 0, "100");
    fireEvent.click(screen.getByRole("button", { name: "Agregar ítem" }));
    cargar("Descripción", 1, "Filtro");
    cargar("Precio unitario", 1, "x");
    fireEvent.click(screen.getByRole("button", { name: "Guardar presupuesto" }));

    expect((await screen.findByRole("alert")).textContent).toBe(
      "Revisá los ítems marcados.",
    );
    expect(valor("Descripción", 0)).toBe("Cambio de aceite");
    expect(valor("Precio unitario", 1)).toBe("x");

    fireEvent.click(screen.getByRole("button", { name: "Quitar ítem 1" }));
    const precio = screen.getByLabelText("Precio unitario");
    expect(precio.getAttribute("aria-invalid")).toBe("true");
    expect(
      document.getElementById(precio.getAttribute("aria-describedby")!)!
        .textContent,
    ).toBe("Ingresá un precio válido.");
  });
});
