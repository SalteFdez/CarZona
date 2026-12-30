import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import PaginaVenta from "../app/ventas/[id]/page";
import { guardarVenta } from "../app/ventas/actions";
import PaginaNueva from "../app/ventas/nueva/page";
import PaginaVentas from "../app/ventas/page";
import { exigirEmpleado } from "../lib/sesion";
import { ESTADO_INICIAL_VENTA } from "../lib/venta-formulario";
import { listarVentas, obtenerVenta, registrarVenta } from "../lib/ventas";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn(), exigirAdmin: vi.fn() }));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const publica = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);

// Cada venta del archivo usa una clave de esta lista: la limpieza solo toca esas filas.
const claves: string[] = [];
function nuevaClave(): string {
  const clave = randomUUID();
  claves.push(clave);
  return clave;
}

afterAll(async () => {
  const { error } = await servidor.from("ventas").delete().in("clave", claves);
  if (error) throw error;
});

beforeEach(() => {
  vi.mocked(exigirEmpleado).mockResolvedValue({
    empleadoId: null as unknown as string,
    nombre: "Empleado de prueba",
    rol: "empleado",
  });
});

type Fila = [descripcion: string, cantidad: string, precio: string];

function formulario(clave: string, medio: string, filas: Fila[]): FormData {
  const datos = new FormData();
  datos.set("clave_envio", clave);
  datos.set("medio", medio);
  filas.forEach(([descripcion, cantidad, precio], i) => {
    datos.append("clave", `f${i}`);
    datos.append("descripcion", descripcion);
    datos.append("cantidad", cantidad);
    datos.append("precio", precio);
  });
  return datos;
}

async function cobrar(datos: FormData): Promise<string> {
  const error = await guardarVenta(ESTADO_INICIAL_VENTA, datos).catch((e) => e);
  return /\/ventas\/([0-9a-f-]{36})/.exec(error.digest)![1];
}

async function cuantas(clave: string): Promise<number> {
  const { data, error } = await servidor.from("ventas").select("id").eq("clave", clave);
  if (error) throw error;
  return data.length;
}

describe("vender productos sueltos", () => {
  it("guarda la venta con el total exacto y el medio de pago", async () => {
    const id = await cobrar(
      formulario(nuevaClave(), "transferencia", [
        [" Aceite 1 L ", "1,5", "9.999,99"],
        ["Lámpara H7", "3", "0,10"],
      ]),
    );
    // 1,5 × 9.999,99 = 14.999,985 → 14.999,99; más 0,30.
    const venta = await obtenerVenta(id);
    expect(venta).toMatchObject({
      total: 15000.29,
      medio: "transferencia",
      productos: "Aceite 1 L, Lámpara H7",
    });
    expect(venta!.items.map((i) => i.subtotal)).toEqual([14999.99, 0.3]);
    expect((await listarVentas()).find((v) => v.id === id)?.total).toBe(15000.29);
  });

  it.each<[string, string, Fila[]]>([
    ["sin ítems", "efectivo", []],
    ["con un ítem vacío", "efectivo", [["Aceite", "1", "100"], ["", "", ""]]],
    ["con cantidad cero", "efectivo", [["Aceite", "0", "100"]]],
    ["sin medio de pago", "", [["Aceite", "1", "100"]]],
    ["con un medio inventado", "cheque", [["Aceite", "1", "100"]]],
  ])("no guarda nada %s", async (_caso, medio, filas) => {
    const clave = nuevaClave();
    const estado = await guardarVenta(ESTADO_INICIAL_VENTA, formulario(clave, medio, filas));
    expect(estado.error).toBeTruthy();
    expect(estado.errorMedio !== null).toBe(medio !== "efectivo");
    expect(await cuantas(clave)).toBe(0);
  });

  it("si la base rechaza un ítem, no queda la venta", async () => {
    const clave = nuevaClave();
    await expect(
      registrarVenta({
        clave,
        vendidoPor: null,
        medio: "efectivo",
        items: [
          { descripcion: "Bien", cantidad: "1", precio_unitario: "10" },
          { descripcion: "Mal", cantidad: "0", precio_unitario: "10" },
        ],
      }),
    ).rejects.toThrow();
    expect(await cuantas(clave)).toBe(0);
  });

  it("enviar dos veces el mismo formulario, a la vez o después, cobra una sola", async () => {
    const clave = nuevaClave();
    const datos = () => formulario(clave, "efectivo", [["Aceite", "2", "100,50"]]);
    const [uno, dos] = await Promise.all([cobrar(datos()), cobrar(datos())]);
    const tres = await cobrar(datos());
    expect(new Set([uno, dos, tres]).size).toBe(1);
    expect(await cuantas(clave)).toBe(1);
    expect((await obtenerVenta(uno))!.total).toBe(201);
  });

  it("volver atrás y cambiar algo avisa, sin tocar la venta cobrada", async () => {
    const clave = nuevaClave();
    const id = await cobrar(formulario(clave, "efectivo", [["Aceite", "1", "100"]]));
    for (const datos of [
      formulario(clave, "efectivo", [["Aceite", "2", "100"]]),
      formulario(clave, "tarjeta", [["Aceite", "1", "100"]]),
    ]) {
      const estado = await guardarVenta(ESTADO_INICIAL_VENTA, datos);
      expect(estado.error).toMatch(/ya se registró/);
    }
    expect(await obtenerVenta(id)).toMatchObject({ total: 100, medio: "efectivo" });
  });
});

describe("acceso a ventas", () => {
  it("sin sesión, la acción y las páginas se rechazan y no se cobra nada", async () => {
    vi.mocked(exigirEmpleado).mockRejectedValue(new Error("Sin sesión"));
    const clave = nuevaClave();
    await expect(
      guardarVenta(ESTADO_INICIAL_VENTA, formulario(clave, "efectivo", [["Aceite", "1", "100"]])),
    ).rejects.toThrow("Sin sesión");
    await expect(PaginaVentas()).rejects.toThrow("Sin sesión");
    await expect(PaginaNueva()).rejects.toThrow("Sin sesión");
    await expect(PaginaVenta({ params: Promise.resolve({ id: "x" }) })).rejects.toThrow("Sin sesión");
    expect(await cuantas(clave)).toBe(0);
  });

  it("la clave pública no lee, escribe ni ejecuta nada", async () => {
    const id = await cobrar(formulario(nuevaClave(), "efectivo", [["Testigo", "1", "10"]]));
    const item = { venta_id: id, descripcion: "x", cantidad: 1, precio_unitario: 1, orden: 9 };
    const intentos = await Promise.all([
      publica.from("ventas").select("*"),
      publica.from("venta_items").select("*"),
      publica.from("ventas_resumen").select("*"),
      publica.from("ventas").insert({ clave: nuevaClave(), medio: "efectivo" }),
      publica.from("venta_items").insert(item),
      publica.from("venta_items").update({ precio_unitario: 1 }).eq("venta_id", id),
      publica.from("ventas").delete().eq("id", id),
      publica.rpc("registrar_venta", { p_clave: nuevaClave(), p_vendido_por: null, p_medio: "efectivo", p_items: [item] }),
    ]);
    expect(intentos.map((r) => r.error?.code)).toEqual(Array(8).fill("42501"));
    expect((await obtenerVenta(id))?.total).toBe(10);
  });
});
