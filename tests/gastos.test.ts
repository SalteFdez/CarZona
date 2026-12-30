import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { anular, guardarGasto, guardarPago } from "../app/gastos/actions";
import PaginaGastos from "../app/gastos/page";
import { hoyEnArgentina } from "../lib/dias";
import { egresoInicial } from "../lib/gasto-formulario";
import { egresosDelMes, registrarGasto } from "../lib/gastos";
import { exigirAdmin } from "../lib/sesion";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn(), exigirAdmin: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const publica = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);

// Un mes viejo que nadie carga a mano, para comprobar los totales; se limpia por clave.
const MES = "2020-02";
const claves: string[] = [];
let empleadoId: string;

function nuevaClave(): string {
  const clave = randomUUID();
  claves.push(clave);
  return clave;
}

beforeAll(async () => {
  const { data, error } = await servidor
    .from("empleados")
    .insert({ nombre: "Empleado de gastos", rol: "admin" })
    .select("id")
    .single();
  if (error) throw error;
  empleadoId = data.id;
});

afterAll(async () => {
  for (const { error } of [
    await servidor.from("gastos").delete().in("clave", claves),
    await servidor.from("pagos_empleados").delete().in("clave", claves),
    await servidor.from("empleados").delete().eq("id", empleadoId),
  ]) {
    if (error) throw error;
  }
});

beforeEach(() => {
  vi.mocked(exigirAdmin).mockResolvedValue({ empleadoId, nombre: "Admin", rol: "admin" });
});

const previo = egresoInicial("", "");

function formulario(cambios: Record<string, string>): FormData {
  const datos = new FormData();
  const valores = {
    clave_envio: nuevaClave(),
    fecha: `${MES}-29`,
    concepto: "Alquiler",
    empleado: empleadoId,
    tipo: "jornal",
    monto: "1.000,50",
    medio: "efectivo",
    ...cambios,
  };
  for (const [campo, valor] of Object.entries(valores)) datos.set(campo, valor);
  return datos;
}

async function filas(tabla: "gastos" | "pagos_empleados", clave: string) {
  const { data, error } = await servidor.from(tabla).select("*").eq("clave", clave);
  if (error) throw error;
  return data;
}

const manana = () => hoyEnArgentina(new Date(Date.now() + 24 * 3600_000));

describe("gastos y pagos", () => {
  it("suma gastos y pagos del mes, y lo anulado deja de contar sin borrarse", async () => {
    const antes = await egresosDelMes(MES);
    const gasto = nuevaClave();
    const pago = nuevaClave();
    expect(await guardarGasto(previo, formulario({ clave_envio: gasto, concepto: " Alquiler " }))).toMatchObject({ guardado: true });
    expect(await guardarPago(previo, formulario({ clave_envio: pago, monto: "0,10", fecha: `${MES}-01` }))).toMatchObject({ guardado: true });

    const conAmbos = await egresosDelMes(MES);
    expect(conAmbos.gastos - antes.gastos).toBeCloseTo(1000.5, 2);
    expect(conAmbos.pagos - antes.pagos).toBeCloseTo(0.1, 2);
    expect(conAmbos.total - antes.total).toBeCloseTo(1000.6, 2);

    const [fila] = await filas("gastos", gasto);
    expect(fila).toMatchObject({ concepto: "Alquiler", cargado_por: empleadoId, anulado_at: null });
    const datos = new FormData();
    datos.set("origen", "gasto");
    datos.set("id", fila.id);
    await anular(datos);

    const despues = await egresosDelMes(MES);
    expect(despues.total - antes.total).toBeCloseTo(0.1, 2);
    expect(despues.egresos.find((e) => e.id === fila.id)?.anulado).toBe(true);
    const [anulada] = await filas("gastos", gasto);
    expect(anulada).toMatchObject({ anulado_por: empleadoId });

    await anular(datos);
    expect((await filas("gastos", gasto))[0].anulado_at).toBe(anulada.anulado_at);
  });

  it.each([
    ["monto", "0"],
    ["monto", "-5"],
    ["monto", "1,234"],
    ["fecha", ""],
    ["fecha", "2026-02-30"],
    ["fecha", "0026-01-01"],
    ["fecha", manana()],
    ["medio", "cheque"],
  ])("rechaza %s = %j en gastos y pagos", async (campo, valor) => {
    for (const [accion, tabla] of [
      [guardarGasto, "gastos"],
      [guardarPago, "pagos_empleados"],
    ] as const) {
      const clave = nuevaClave();
      const estado = await accion(previo, formulario({ clave_envio: clave, [campo]: valor }));
      expect(Object.keys(estado.errores)).toEqual([campo]);
      expect(estado.valores).toMatchObject({ [campo]: valor });
      expect(await filas(tabla, clave)).toEqual([]);
    }
  });

  it("pide concepto en el gasto, y empleado y tipo en el pago", async () => {
    expect((await guardarGasto(previo, formulario({ concepto: "  " }))).errores.concepto).toBeTruthy();
    expect((await guardarPago(previo, formulario({ empleado: "", tipo: "propina" }))).errores).toEqual({
      empleado: expect.any(String),
      tipo: expect.any(String),
    });
    expect((await guardarPago(previo, formulario({ empleado: randomUUID() }))).error).toMatch(/no existe/);
  });

  it("la base también rechaza una fecha futura", async () => {
    await expect(
      registrarGasto({ claveEnvio: nuevaClave(), fecha: manana(), concepto: "x", monto: "1", medio: "efectivo", cargadoPor: null }),
    ).rejects.toThrow("La fecha no puede ser futura.");
  });

  it("reenviar no duplica, y reenviar con cambios avisa", async () => {
    for (const [accion, tabla] of [
      [guardarGasto, "gastos"],
      [guardarPago, "pagos_empleados"],
    ] as const) {
      const clave = nuevaClave();
      const enviar = (cambios = {}) => accion(previo, formulario({ clave_envio: clave, ...cambios }));
      const estados = await Promise.all([enviar(), enviar()]);
      expect(estados.map((e) => e.guardado)).toEqual([true, true]);
      expect(estados[0].claveEnvio).not.toBe(clave);
      expect((await enviar({ monto: "2" })).error).toMatch(/ya se registró/);
      expect((await filas(tabla, clave)).map((f) => f.monto)).toEqual([1000.5]);
    }
  });
});

describe("acceso a gastos", () => {
  it("sin permiso de admin, la página y las acciones se rechazan y no cambia nada", async () => {
    const existente = nuevaClave();
    await guardarGasto(previo, formulario({ clave_envio: existente }));
    const [fila] = await filas("gastos", existente);
    // exigirAdmin redirige igual a quien no tiene sesión y a quien es empleado (se prueba en acceso.test.ts).
    vi.mocked(exigirAdmin).mockRejectedValue(new Error("Sin permiso"));

    const clave = nuevaClave();
    const datos = new FormData();
    datos.set("origen", "gasto");
    datos.set("id", fila.id);
    await expect(guardarGasto(previo, formulario({ clave_envio: clave }))).rejects.toThrow("Sin permiso");
    await expect(guardarPago(previo, formulario({ clave_envio: clave }))).rejects.toThrow("Sin permiso");
    await expect(anular(datos)).rejects.toThrow("Sin permiso");
    await expect(PaginaGastos({ searchParams: Promise.resolve({}) })).rejects.toThrow("Sin permiso");
    expect(await filas("gastos", clave)).toEqual([]);
    expect(await filas("pagos_empleados", clave)).toEqual([]);
    expect((await filas("gastos", existente))[0].anulado_at).toBeNull();
  });

  it("la clave pública no lee, escribe ni ejecuta nada", async () => {
    const comun = { fecha: `${MES}-01`, monto: 1, medio: "efectivo" };
    const p = { p_fecha: comun.fecha, p_monto: 1, p_medio: "efectivo", p_cargado_por: null };
    const intentos = await Promise.all([
      publica.from("gastos").select("*"),
      publica.from("pagos_empleados").select("*"),
      publica.from("egresos").select("*"),
      publica.from("gastos").insert({ ...comun, clave: nuevaClave(), concepto: "x" }),
      publica.from("pagos_empleados").insert({ ...comun, clave: nuevaClave(), empleado_id: empleadoId, tipo: "sueldo" }),
      publica.from("gastos").update({ monto: 1 }).in("clave", claves),
      publica.from("pagos_empleados").delete().in("clave", claves),
      publica.rpc("totales_egresos", { p_desde: comun.fecha, p_hasta: comun.fecha }),
      publica.rpc("registrar_gasto", { ...p, p_clave: nuevaClave(), p_concepto: "x" }),
      publica.rpc("registrar_pago_empleado", { ...p, p_clave: nuevaClave(), p_empleado_id: empleadoId, p_tipo: "sueldo" }),
    ]);
    expect(intentos.map((r) => r.error?.code)).toEqual(Array(10).fill("42501"));
  });
});
