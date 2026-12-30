// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Confirmacion } from "../components/confirmacion";

afterEach(cleanup);

describe("Confirmacion", () => {
  it("muestra el cliente y el vehículo registrados", () => {
    render(
      <Confirmacion
        confirmacion={{
          cliente: { id: "cliente-ficticio", nombre: "Juan Prueba" },
          vehiculo: { id: "vehiculo-ficticio", patente: "AB123CD" },
        }}
      />,
    );

    expect(screen.getByText("Juan Prueba")).toBeTruthy();
    expect(screen.getByText("AB123CD")).toBeTruthy();
  });
});
