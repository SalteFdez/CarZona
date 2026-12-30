import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import PaginaCierresEmpleados from "../app/cierres/empleados/page";
import { cierreTaller } from "../lib/cierres";
import { cierreEmpleados } from "../lib/cierres-empleados";
import { leerPeriodo } from "../lib/periodos";
import { exigirAdmin } from "../lib/sesion";
import { publica, sembrador } from "./datos-caja";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn(), exigirAdmin: vi.fn() }));

// Los años 2023 y 2024 son solo de este archivo.
const datos = sembrador("893", "2023-01-01", "2024-12-31");
const [ANA, BETO, CARO, DANI] = ["Ana", "Beto", "Caro inactiva", "Dani inactivo"].map(datos.nombre);

async function cierre(tipo: string, dia: string) {
  const todos = await cierreEmpleados(leerPeriodo(tipo, dia)!);
  return Object.fromEntries(
    todos
      .filter((e) => e.nombre.startsWith(datos.nombre("")))
      .map(({ nombre, facturado, pagado, servis, diferencia }) => [nombre, { facturado, pagado, servis, diferencia }]),
  );
}
const CERO = { facturado: 0, pagado: 0, servis: 0, diferencia: 0 };

beforeAll(async () => {
  await datos.limpiar();
  const ana = await datos.empleado("Ana");
  await datos.empleado("Beto");
  const caro = await datos.empleado("Caro inactiva", false);
  await datos.empleado("Dani inactivo", false);
  // La semana del 01/01/2024 al 07/01/2024. Horas en UTC: Argentina es UTC-3.
  await datos.servis(ana, "2024-01-01T02:59:59Z", 5); // domingo 31/12, 23:59:59
  await datos.servis(ana, "2024-01-01T03:00:00Z", 1000.1);
  await datos.servis(ana, "2024-01-08T02:59:59Z", 2000.2, "tarjeta"); // domingo 07/01, 23:59:59
  await datos.servis(ana, "2024-01-08T03:00:00Z", 7);
  await datos.pago(ana, "2024-01-07", 500.05);
  await datos.pago(ana, "2024-01-07", 100, "transferencia");
  await datos.pago(ana, "2024-01-07", 9999, "efectivo", true);
  await datos.pago(caro, "2024-01-20", 300);
  await datos.venta(ana, "2024-01-02T15:00:00Z", 888); // las ventas no son servis
});
afterAll(datos.limpiar);

describe("cierres por empleado", () => {
  it("compara lo pagado con lo facturado de sus servis, sin multiplicar filas ni sumar anulados", async () => {
    expect(await cierre("semana", "2024-01-03")).toEqual({
      [ANA]: { facturado: 3000.3, pagado: 600.05, servis: 2, diferencia: 2400.25 },
      [BETO]: CERO,
    });
  });

  it("los desactivados aparecen solo si tienen movimientos", async () => {
    const enero = await cierre("mes", "2024-01-15");
    expect(enero[`${CARO} (sin acceso)`]).toEqual({ ...CERO, pagado: 300, diferencia: -300 });
    expect(Object.keys(enero)).not.toContain(`${DANI} (sin acceso)`);
    expect(enero[ANA]).toMatchObject({ facturado: 3007.3, servis: 3 });
    expect(await cierre("anio", "2024-05-05")).toEqual(enero);
    expect((await cierre("anio", "2023-05-05"))[ANA]).toEqual({ facturado: 5, pagado: 0, servis: 1, diferencia: 5 });
  });

  it("la suma por empleado coincide con el cierre del taller", async () => {
    const periodo = leerPeriodo("mes", "2024-01-15")!;
    const [porEmpleado, { totales }] = await Promise.all([cierreEmpleados(periodo), cierreTaller(periodo)]);
    expect(porEmpleado.reduce((t, e) => t + e.facturado, 0)).toBeCloseTo(totales.servis, 2);
    expect(porEmpleado.reduce((t, e) => t + e.pagado, 0)).toBeCloseTo(totales.pagos, 2);
  });

  it("sin permiso de admin o con la clave pública no se ve", async () => {
    vi.mocked(exigirAdmin).mockRejectedValue(new Error("Sin permiso"));
    await expect(PaginaCierresEmpleados({ searchParams: Promise.resolve({}) })).rejects.toThrow("Sin permiso");
    const { error } = await publica.rpc("totales_por_empleado", { p_desde: "2024-01-01", p_hasta: "2024-01-31" });
    expect(error?.code).toBe("42501");
  });
});
