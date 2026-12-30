import { describe, expect, it } from "vitest";
import { leerPeriodo, periodoOActual } from "../lib/periodos";

const HOY = "2026-12-30";

describe("períodos", () => {
  it.each([
    ["semana", "2025-12-31", "2025-12-29", "2026-01-04", "2025-12-28", "2026-01-05"], // cruza de año
    ["semana", "2026-01-04", "2025-12-29", "2026-01-04", "2025-12-28", "2026-01-05"], // domingo
    ["semana", "2026-01-05", "2026-01-05", "2026-01-11", "2026-01-04", "2026-01-12"], // lunes
    ["mes", "2024-02-10", "2024-02-01", "2024-02-29", "2024-01-31", "2024-03-01"],
    ["anio", "2025-07-01", "2025-01-01", "2025-12-31", "2024-12-31", "2026-01-01"],
    ["semana", HOY, "2026-12-28", "2027-01-03", "2026-12-27", null], // en curso
    ["semana", "2020-01-02", "2019-12-30", "2020-01-05", null, "2020-01-06"], // primer período
  ])("%s de %s", (tipo, dia, desde, hasta, anterior, siguiente) => {
    expect(leerPeriodo(tipo, dia, HOY)).toMatchObject({ desde, hasta, anterior, siguiente });
  });

  it("titula y marca el que está en curso", () => {
    expect(leerPeriodo("mes", HOY, HOY)).toMatchObject({ titulo: "Diciembre de 2026", enCurso: true });
    expect(leerPeriodo("anio", "2025-01-01", HOY)).toMatchObject({ titulo: "Año 2025", enCurso: false });
  });

  it.each([
    ["dia", HOY], ["toString", HOY], [undefined, HOY], [["mes"], HOY],
    ["mes", "2026-12-31"], ["mes", "2026-02-30"], ["mes", "2019-12-31"], ["mes", undefined], ["mes", [HOY]],
  ])("rechaza tipo %j con día %j", (tipo, dia) => {
    expect(leerPeriodo(tipo, dia, HOY)).toBeNull();
    expect(periodoOActual(tipo, dia ?? "x")).toMatchObject({ tipo: "mes", enCurso: true });
  });
});
