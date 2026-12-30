import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cerrarDesdeFormulario } from "../app/caja/actions";
import PaginaCaja from "../app/caja/page";
import { cerrarCaja, diasPendientes, obtenerCaja } from "../lib/caja";
import { esDiaRegistrable, hoyEnArgentina, sumarDias } from "../lib/dias";
import { exigirAdmin } from "../lib/sesion";
import { publica, sembrador, servidor } from "./datos-caja";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn(), exigirAdmin: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

// Días viejos propios de este archivo.
const [ANTES, DIA, DESPUES] = ["2020-06-09", "2020-06-10", "2020-06-11"];
const datos = sembrador("891", "2020-06-01", "2020-06-30");
const previo = { guardado: false, error: null, errores: {} };
let admin: string;

function formulario(cambios: Record<string, string> = {}): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries({ dia: DIA, saldo: "1.000", contado: "1.500,25", ...cambios })) f.set(k, v);
  return f;
}
const pendientes = async () => Object.fromEntries((await diasPendientes("2020-06-01", "2020-06-30")).map((p) => [p.dia, p.motivo]));
const filas = async (dia: string) => (await servidor.from("cierres_caja").select("*").eq("dia", dia)).data!;

beforeAll(async () => {
  await datos.limpiar();
  admin = await datos.empleado("Admin");
  // Bordes del día argentino (UTC-3): 23:59:59 del día anterior, 00:00 y 23:59:59 del día, 00:00 del siguiente.
  await datos.venta(admin, "2020-06-10T02:59:59Z", 7);
  await datos.venta(admin, "2020-06-10T03:00:00Z", 100.1);
  await datos.servis(admin, "2020-06-11T02:59:59Z", 1000.2);
  await datos.venta(admin, "2020-06-11T03:00:00Z", 9);
  await datos.servis(admin, `${DIA}T15:00:00Z`, 500, "tarjeta");
  await datos.venta(admin, `${DIA}T15:00:00Z`, 50.5, "transferencia");
  await datos.gasto(admin, DIA, 300.05);
  await datos.gasto(admin, DIA, 5000, "efectivo", true);
  await datos.pago(admin, DIA, 200, "efectivo");
  await datos.pago(admin, DIA, 40, "transferencia");
  await datos.pago(admin, DIA, 8000, "efectivo", true);
});
afterAll(datos.limpiar);
beforeEach(() => {
  vi.mocked(exigirAdmin).mockResolvedValue({ empleadoId: admin, nombre: "Admin", rol: "admin" });
});

describe("caja diaria", () => {
  it("suma por medio lo del día argentino, sin lo anulado", async () => {
    const { totales, cierre } = await obtenerCaja(DIA);
    expect(cierre).toBeNull();
    expect(totales).toEqual({
      entradasPorMedio: { efectivo: 1100.3, transferencia: 50.5, tarjeta: 500 },
      salidasPorMedio: { efectivo: 500.05, transferencia: 40, tarjeta: 0 },
      servis: 1500.2, ventas: 150.6, gastos: 300.05, pagos: 240,
      entradas: 1650.8, salidas: 540.05, resultado: 1110.75,
    });
    expect((await obtenerCaja(ANTES)).totales.entradas).toBe(7);
    expect((await obtenerCaja(DESPUES)).totales.entradas).toBe(9);
  });

  it("cierra, avisa si algo cambia y deja un solo cierre al volver a cerrar", async () => {
    expect(await pendientes()).toEqual({ [ANTES]: "sin_cerrar", [DIA]: "sin_cerrar", [DESPUES]: "sin_cerrar" });

    expect(await cerrarDesdeFormulario(previo, formulario())).toMatchObject({ guardado: true });
    let caja = await obtenerCaja(DIA);
    expect(caja).toMatchObject({
      cambio: false,
      cierre: { saldoInicial: 1000, esperado: 1600.25, contado: 1500.25, diferencia: -100, cerradoPor: datos.nombre("Admin") },
    });
    expect(await pendientes()).toEqual({ [ANTES]: "sin_cerrar", [DESPUES]: "sin_cerrar" });
    expect((await obtenerCaja(DESPUES)).saldoSugerido).toBe(1500.25);
    expect((await obtenerCaja(DIA)).saldoSugerido).not.toBe(1500.25);

    const gasto = await datos.gasto(admin, DIA, 100);
    caja = await obtenerCaja(DIA);
    expect(caja).toMatchObject({ cambio: true, cierre: { esperado: 1600.25 } });
    expect((await pendientes())[DIA]).toBe("cambio");

    await Promise.all([cerrarDesdeFormulario(previo, formulario()), cerrarDesdeFormulario(previo, formulario())]);
    expect(await obtenerCaja(DIA)).toMatchObject({ cambio: false, cierre: { esperado: 1500.25, diferencia: 0 } });
    expect(await filas(DIA)).toHaveLength(1);

    await servidor.from("gastos").update({ anulado_at: new Date().toISOString() }).eq("id", gasto);
    expect((await obtenerCaja(DIA)).cambio).toBe(true);
  });

  it("avisa también si el día cerrado se quedó sin movimientos, y admite un esperado negativo", async () => {
    const dia = "2020-06-20";
    const gasto = await datos.gasto(admin, dia, 10);
    await cerrarCaja({ dia, saldoInicial: "0", contado: "0", cerradoPor: admin });
    expect((await obtenerCaja(dia)).cierre).toMatchObject({ esperado: -10, diferencia: 10 });
    await servidor.from("gastos").update({ anulado_at: new Date().toISOString() }).eq("id", gasto);
    expect((await pendientes())[dia]).toBe("cambio");
  });

  it("rechaza montos inválidos y días futuros o imposibles", async () => {
    const mal = await cerrarDesdeFormulario(previo, formulario({ dia: "2020-06-15", saldo: "", contado: "-5" }));
    expect(Object.keys(mal.errores)).toEqual(["saldo", "contado"]);
    const manana = sumarDias(hoyEnArgentina(), 1);
    for (const dia of [manana, "2020-02-30", "2019-12-31", ""]) {
      expect((await cerrarDesdeFormulario(previo, formulario({ dia }))).error).toBeTruthy();
    }
    await expect(cerrarCaja({ dia: manana, saldoInicial: "0", contado: "0", cerradoPor: null })).rejects.toThrow(
      "No se puede cerrar un día futuro.",
    );
    expect(await filas("2020-06-15")).toEqual([]);
    expect(await filas(manana)).toEqual([]);
    expect(esDiaRegistrable(hoyEnArgentina())).toBe(true);
  });

  it("hoy no aparece como pendiente", async () => {
    expect((await diasPendientes()).map((p) => p.dia)).not.toContain(hoyEnArgentina());
  });
});

describe("acceso a la caja", () => {
  it("sin permiso de admin no se ve ni se cierra", async () => {
    // exigirAdmin rechaza igual a un empleado y a quien no tiene sesión (se prueba en acceso.test.ts).
    vi.mocked(exigirAdmin).mockRejectedValue(new Error("Sin permiso"));
    await expect(PaginaCaja({ searchParams: Promise.resolve({ dia: DIA }) })).rejects.toThrow("Sin permiso");
    await expect(cerrarDesdeFormulario(previo, formulario({ dia: "2020-06-15" }))).rejects.toThrow("Sin permiso");
    expect(await filas("2020-06-15")).toEqual([]);
  });

  it("la clave pública no lee, escribe ni ejecuta nada", async () => {
    const r = await Promise.all([
      ...["cierres_caja", "movimientos", "caja_diaria", "cierres_pendientes"].map((t) => publica.from(t).select("*")),
      publica.from("cierres_caja").insert({ dia: "2020-06-15" }),
      publica.from("cierres_caja").update({ contado: 1 }).eq("dia", DIA),
      publica.from("cierres_caja").delete().eq("dia", DIA),
      publica.rpc("totales_caja", { p_desde: DIA, p_hasta: DIA }),
      publica.rpc("cerrar_caja", { p_dia: DIA, p_saldo_inicial: 0, p_contado: 0, p_cerrado_por: null }),
    ]);
    expect(r.map((x) => x.error?.code)).toEqual(Array(9).fill("42501"));
  });
});
