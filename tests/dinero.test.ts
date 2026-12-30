import { describe, expect, it } from "vitest";
import { leerDecimal, totalEnVivo } from "../lib/dinero";

describe("leerDecimal", () => {
  it.each([
    ["1234,56", "1234.56"],
    ["1234.56", "1234.56"],
    ["1.234,56", "1234.56"],
    ["1.500", "1500.00"],
    ["1.250.000", "1250000.00"],
    [" 2,5 ", "2.50"],
    ["0", "0.00"],
    ["007", "7.00"],
  ])("lee %j como %s", (texto, esperado) => {
    expect(leerDecimal(texto)).toBe(esperado);
  });

  it.each(["", "abc", "-1", "1,234", "1.23.4", "1e3", "12345678901"])(
    "rechaza %j",
    (texto) => {
      expect(leerDecimal(texto)).toBeNull();
    },
  );
});

describe("totalEnVivo", () => {
  it("suma sin errores de coma flotante y omite lo incompleto", () => {
    expect(
      totalEnVivo([
        { cantidad: "3", precio: "0,10" },
        { cantidad: "1,5", precio: "1.000,33" },
        { cantidad: "1", precio: "" },
      ]),
    ).toBe(1500.8);
  });
});
