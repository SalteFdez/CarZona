import { describe, expect, it } from "vitest";
import { esDia, esMes, formatearDia, hoyEnArgentina, limitesDelMes } from "../lib/dias";

describe("días de calendario", () => {
  it("el día cambia a la medianoche de Argentina, no a la de UTC", () => {
    expect(hoyEnArgentina(new Date("2027-01-01T02:59:59Z"))).toBe("2026-12-31");
    expect(hoyEnArgentina(new Date("2027-01-01T03:00:00Z"))).toBe("2027-01-01");
  });

  it("valida días y meses reales", () => {
    expect(["2028-02-29", "2027-02-29", "2027-1-1", ""].map(esDia)).toEqual([true, false, false, false]);
    expect(["2027-12", "2027-13", undefined].map(esMes)).toEqual([true, false, false]);
  });

  it("muestra el mismo día que se guardó y calcula los límites del mes", () => {
    expect(formatearDia("2026-12-30")).toBe("30/12/2026");
    expect(limitesDelMes("2028-02")).toEqual({ desde: "2028-02-01", hasta: "2028-02-29" });
    expect(limitesDelMes("2026-12")).toEqual({ desde: "2026-12-01", hasta: "2026-12-31" });
  });
});
