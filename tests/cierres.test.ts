import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import PaginaCierres from "../app/cierres/page";
import { cerrarCaja } from "../lib/caja";
import { avisosDeCaja, cierreTaller } from "../lib/cierres";
import { leerPeriodo } from "../lib/periodos";
import { exigirAdmin } from "../lib/sesion";
import { sembrador } from "./datos-caja";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn(), exigirAdmin: vi.fn() }));

// Los años 2021 y 2022 son solo de este archivo.
const datos = sembrador("892", "2021-01-01", "2022-12-31");
const cierre = (tipo: string, dia: string) => cierreTaller(leerPeriodo(tipo, dia)!);

beforeAll(async () => {
  await datos.limpiar();
  const admin = await datos.empleado("Admin");
  // La semana del 27/12/2021 al 02/01/2022 cruza de año. Horas en UTC: Argentina es UTC-3.
  await datos.venta(admin, "2021-12-27T02:59:59Z", 1); // domingo 26, 23:59:59
  await datos.venta(admin, "2021-12-27T03:00:00Z", 10); // lunes 27, 00:00
  await datos.servis(admin, "2022-01-01T02:59:59Z", 100.55, "tarjeta"); // 31/12, 23:59:59
  await datos.servis(admin, "2022-01-01T03:00:00Z", 1000, "transferencia"); // 01/01, 00:00
  await datos.gasto(admin, "2022-01-02", 30.05);
  await datos.gasto(admin, "2022-01-02", 9999, "efectivo", true);
  await datos.pago(admin, "2022-01-03", 4000);
  await datos.pago(admin, "2022-01-31", 500, "transferencia");
  await datos.pago(admin, "2022-01-31", 9999, "efectivo", true);
  await cerrarCaja({ dia: "2022-01-01", saldoInicial: "0", contado: "0", cerradoPor: admin });
  await cerrarCaja({ dia: "2022-01-02", saldoInicial: "0", contado: "0", cerradoPor: admin });
  await datos.gasto(admin, "2022-01-02", 0.5);
});
afterAll(datos.limpiar);

describe("cierres del taller", () => {
  it("semana de lunes a domingo, aunque cruce de año", async () => {
    const { totales, ...pendientes } = await cierre("semana", "2022-01-01");
    expect(totales).toMatchObject({
      servis: 1100.55, ventas: 10, entradas: 1110.55, gastos: 30.55, pagos: 0, salidas: 30.55, resultado: 1080,
    });
    // Sin cerrar: 27/12 y 31/12. Cambiado: 02/01. El 01/01 está bien cerrado.
    expect(pendientes).toEqual({ sinCerrar: 2, cambiados: 1 });
  });

  it("mes y año, con un resultado negativo", async () => {
    expect((await cierre("mes", "2021-12-15")).totales).toMatchObject({ entradas: 111.55, salidas: 0, resultado: 111.55 });
    const enero = await cierre("mes", "2022-01-15");
    expect(enero.totales).toMatchObject({ servis: 1000, ventas: 0, gastos: 30.55, pagos: 4500, resultado: -3530.55 });
    expect(await cierre("anio", "2022-06-01")).toEqual(enero);
    expect((await cierre("anio", "2021-06-01")).totales.entradas).toBe(111.55);
  });

  it("un período sin movimientos da cero y sin avisos", async () => {
    const vacio = await cierre("mes", "2022-08-01");
    expect(vacio.totales).toMatchObject({ entradas: 0, salidas: 0, resultado: 0 });
    expect(avisosDeCaja(vacio)).toEqual([]);
    expect(avisosDeCaja({ ...vacio, sinCerrar: 1, cambiados: 2 })).toHaveLength(2);
  });

  it("sin permiso de admin no se ve", async () => {
    vi.mocked(exigirAdmin).mockRejectedValue(new Error("Sin permiso"));
    await expect(PaginaCierres({ searchParams: Promise.resolve({}) })).rejects.toThrow("Sin permiso");
  });
});
