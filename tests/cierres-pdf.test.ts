import { PDFDocument } from "pdf-lib";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as getCaja } from "../app/caja/pdf/route";
import { GET as getEmpleados } from "../app/cierres/empleados/pdf/route";
import { GET as getTaller } from "../app/cierres/pdf/route";
import { cerrarCaja } from "../lib/caja";
import { hoyEnArgentina, sumarDias } from "../lib/dias";
import { DocumentoPdf } from "../lib/pdf";
import { exigirAdmin } from "../lib/sesion";
import { sembrador } from "./datos-caja";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn(), exigirAdmin: vi.fn() }));

// El año 2025, de enero a marzo, es solo de este archivo.
const datos = sembrador("894", "2025-01-01", "2025-03-31");
const DIA = "2025-02-10";
let admin: string;

// Descarga el PDF y devuelve también los renglones que se escribieron en él.
async function bajar(handler: (r: Request) => Promise<Response>, parametros: string) {
  const renglones: string[] = [];
  vi.spyOn(DocumentoPdf.prototype, "texto").mockImplementation((t) => void renglones.push(t));
  vi.spyOn(DocumentoPdf.prototype, "fila").mockImplementation((celdas) => void renglones.push(celdas.join(" | ").replace(/\s/g, " ")));
  const respuesta = await handler(new Request(`http://x/pdf?${parametros}`));
  return { respuesta, renglones };
}

beforeAll(async () => {
  await datos.limpiar();
  admin = await datos.empleado("Ñandú");
  await datos.servis(admin, `${DIA}T15:00:00Z`, 1000.5);
  await datos.venta(admin, `${DIA}T15:00:00Z`, 200, "tarjeta");
  await datos.pago(admin, DIA, 300);
  await cerrarCaja({ dia: DIA, saldoInicial: "50", contado: "750", cerradoPor: admin });
});
afterEach(() => void vi.restoreAllMocks());
afterAll(datos.limpiar);

describe("PDF de los cierres", () => {
  it("cierre diario, con aviso si el día cambió después", async () => {
    const { respuesta, renglones } = await bajar(getCaja, `dia=${DIA}`);
    expect(respuesta.headers.get("content-disposition")).toContain(`caja-${DIA}.pdf`);
    expect(renglones).toEqual(expect.arrayContaining([
      "10/02/2025", "Efectivo | $ 1.000,50", "Tarjeta | $ 200,00", "Al empezar el día | $ 50,00",
      "Esperado | $ 750,50", "Contado | $ 750,00", "Diferencia | -$ 0,50",
    ]));
    expect(renglones.join()).not.toContain("Atención");
    await datos.gasto(admin, DIA, 1);
    const despues = await bajar(getCaja, `dia=${DIA}`);
    expect(despues.renglones.join()).toContain("Atención");
    expect(despues.renglones).toContain("Esperado | $ 750,50");
  });

  it("período del taller y por empleado", async () => {
    const taller = await bajar(getTaller, "tipo=mes&dia=2025-02-01");
    expect(taller.renglones).toEqual(expect.arrayContaining([
      "Febrero de 2025", "Servis | $ 1.000,50", "Ventas | $ 200,00", "Total | $ 1.200,50", "Pagos a empleados | $ 300,00",
    ]));
    const empleados = await bajar(getEmpleados, `tipo=semana&dia=${DIA}`);
    expect(empleados.renglones).toEqual(expect.arrayContaining([
      "Semana del 10/02/2025 al 16/02/2025",
      `${datos.nombre("Ñandú")} | 1 | $ 1.000,50 | $ 300,00 | $ 700,50`,
    ]));
  });

  it("genera archivos PDF reales que no quedan en caché", async () => {
    for (const [handler, parametros] of [
      [getCaja, `dia=${DIA}`],
      [getTaller, "tipo=anio&dia=2025-02-01"],
      [getEmpleados, "tipo=anio&dia=2025-02-01"],
    ] as const) {
      const respuesta = await handler(new Request(`http://x/pdf?${parametros}`));
      expect(respuesta.headers.get("content-type")).toBe("application/pdf");
      expect(respuesta.headers.get("cache-control")).toContain("no-store");
      expect((await PDFDocument.load(await respuesta.arrayBuffer())).getPageCount()).toBeGreaterThan(0);
    }
  });

  it("valida los parámetros de la dirección", async () => {
    const manana = sumarDias(hoyEnArgentina(), 1);
    for (const dia of ["", "x", "2025-02-30", "2019-12-31", manana]) {
      expect((await getCaja(new Request(`http://x/pdf?dia=${dia}`))).status).toBe(400);
      expect((await getTaller(new Request(`http://x/pdf?tipo=mes&dia=${dia}`))).status).toBe(400);
    }
    expect((await getEmpleados(new Request(`http://x/pdf?tipo=siglo&dia=${DIA}`))).status).toBe(400);
    expect((await getTaller(new Request("http://x/pdf"))).status).toBe(400);
    expect((await getCaja(new Request("http://x/pdf?dia=2025-02-11"))).status).toBe(404);
  });

  it("sin permiso de admin no se descarga nada", async () => {
    vi.mocked(exigirAdmin).mockRejectedValue(new Error("Sin permiso"));
    for (const handler of [getCaja, getTaller, getEmpleados]) {
      await expect(handler(new Request(`http://x/pdf?tipo=mes&dia=${DIA}`))).rejects.toThrow("Sin permiso");
    }
  });
});
