import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import PaginaPresupuesto from "../app/presupuestos/[id]/page";
import { guardarPresupuesto } from "../app/presupuestos/actions";
import PaginaNuevo from "../app/presupuestos/nuevo/page";
import PaginaPresupuestos from "../app/presupuestos/page";
import { buscarVehiculos, obtenerVehiculoDeCliente } from "../lib/busqueda";
import { ESTADO_INICIAL_PRESUPUESTO } from "../lib/presupuesto-formulario";
import { crearPresupuesto, listarPresupuestos, obtenerPresupuesto } from "../lib/presupuestos";
import { registrarClienteYVehiculo } from "../lib/registro";
import { exigirEmpleado } from "../lib/sesion";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn(), exigirAdmin: vi.fn() }));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const publica = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);

// Valores propios de este archivo: la limpieza solo toca estas filas.
const TELEFONOS = ["1199002001", "1199002002"];
const PATENTES = ["ZZ820AA", "ZZ820BB"];
const NOMBRE = "Zoé Presupuestada";

let clienteId: string;
let vehiculoId: string;
let vehiculoAjenoId: string;

async function limpiar() {
  const { data } = await servidor.from("clientes").select("id").in("telefono", TELEFONOS);
  const ids = data!.map((fila) => fila.id);
  for (const { error } of [
    await servidor.from("presupuestos").delete().in("cliente_id", ids),
    await servidor.from("clientes").delete().in("id", ids),
    await servidor.from("vehiculos").delete().in("patente", PATENTES),
  ]) {
    if (error) throw error;
  }
}

beforeAll(async () => {
  await limpiar();
  const base = { marca: "Ford", modelo: "Fiesta", consentimiento: true };
  const uno = await registrarClienteYVehiculo({ ...base, nombre: NOMBRE, telefono: TELEFONOS[0], patente: PATENTES[0] });
  const dos = await registrarClienteYVehiculo({ ...base, nombre: "Otro Presupuestado", telefono: TELEFONOS[1], patente: PATENTES[1] });
  clienteId = uno.cliente.id;
  vehiculoId = uno.vehiculo.id;
  vehiculoAjenoId = dos.vehiculo.id;
});

afterAll(limpiar);

beforeEach(() => {
  vi.mocked(exigirEmpleado).mockResolvedValue({
    empleadoId: null as unknown as string,
    nombre: "Empleado de prueba",
    rol: "empleado",
  });
});

type Fila = [descripcion: string, cantidad: string, precio: string];

function formulario(filas: Fila[], vehiculo = vehiculoId): FormData {
  const datos = new FormData();
  datos.set("cliente_id", clienteId);
  datos.set("vehiculo_id", vehiculo);
  filas.forEach(([descripcion, cantidad, precio], i) => {
    datos.append("clave", `f${i}`);
    datos.append("descripcion", descripcion);
    datos.append("cantidad", cantidad);
    datos.append("precio", precio);
  });
  return datos;
}

async function cuantos(): Promise<number> {
  const { count, error } = await servidor
    .from("presupuestos")
    .select("id", { count: "exact", head: true })
    .eq("cliente_id", clienteId);
  if (error) throw error;
  return count!;
}

describe("guardar un presupuesto", () => {
  it("guarda los ítems en orden, con el total exacto, y abre el detalle", async () => {
    const error = await guardarPresupuesto(
      ESTADO_INICIAL_PRESUPUESTO,
      formulario([
        ["  Aceite sintético ", "4,5", "12.350,75"],
        ["Filtro de aire", "3", "0,10"],
        ["Mano de obra", "1", "25.000"],
      ]),
    ).catch((e) => e);
    const id = /\/presupuestos\/([0-9a-f-]{36})/.exec(error.digest)![1];

    const guardado = await obtenerPresupuesto(id);
    // 4,5 × 12.350,75 = 55.578,375 → 55.578,38; más 0,30 y 25.000.
    expect(guardado!.total).toBe(80578.68);
    expect(guardado!.items.map((i) => [i.descripcion, i.cantidad, i.precioUnitario, i.subtotal])).toEqual([
      ["Aceite sintético", 4.5, 12350.75, 55578.38],
      ["Filtro de aire", 3, 0.1, 0.3],
      ["Mano de obra", 1, 25000, 25000],
    ]);
    expect(guardado).toMatchObject({ clienteNombre: NOMBRE, patente: PATENTES[0] });
    expect((await listarPresupuestos()).find((p) => p.id === id)?.total).toBe(80578.68);
  });

  it("deja registrado qué empleado lo armó", async () => {
    const { data: empleado } = await servidor
      .from("empleados")
      .insert({ nombre: "Empleado de presupuestos", rol: "empleado" })
      .select("id")
      .single();
    try {
      vi.mocked(exigirEmpleado).mockResolvedValue({
        empleadoId: empleado!.id,
        nombre: "Empleado de presupuestos",
        rol: "empleado",
      });
      const error = await guardarPresupuesto(
        ESTADO_INICIAL_PRESUPUESTO,
        formulario([["Aceite", "1", "100"]]),
      ).catch((e) => e);
      const id = /\/presupuestos\/([0-9a-f-]{36})/.exec(error.digest)![1];
      const { data } = await servidor.from("presupuestos").select("creado_por").eq("id", id).single();
      expect(data!.creado_por).toBe(empleado!.id);
    } finally {
      await servidor.from("empleados").delete().eq("id", empleado!.id);
    }
  });

  it.each<[string, Fila[], object]>([
    ["sin ítems", [], {}],
    ["con un ítem vacío", [["Aceite", "1", "100"], ["", "", ""]], { f1: { descripcion: expect.any(String), cantidad: expect.any(String), precio: expect.any(String) } }],
    ["con cantidad cero", [["Aceite", "0", "100"]], { f0: { cantidad: expect.any(String) } }],
    ["con precio negativo", [["Aceite", "1", "-5"]], { f0: { precio: expect.any(String) } }],
    ["con tres decimales", [["Aceite", "1", "1,234"]], { f0: { precio: expect.any(String) } }],
  ])("no guarda nada %s", async (_caso, filas, erroresItems) => {
    const antes = await cuantos();
    const estado = await guardarPresupuesto(ESTADO_INICIAL_PRESUPUESTO, formulario(filas));
    expect(estado.error).toBeTruthy();
    expect(estado.erroresItems).toEqual(erroresItems);
    expect(await cuantos()).toBe(antes);
  });

  it("si la base rechaza un ítem, no queda el presupuesto", async () => {
    const antes = await cuantos();
    await expect(
      crearPresupuesto({
        clienteId,
        vehiculoId,
        creadoPor: null,
        items: [
          { descripcion: "Bien", cantidad: "1", precio_unitario: "10" },
          { descripcion: "Mal", cantidad: "0", precio_unitario: "10" },
        ],
      }),
    ).rejects.toThrow();
    expect(await cuantos()).toBe(antes);
  });

  it("rechaza un vehículo que no es del cliente", async () => {
    const antes = await cuantos();
    const estado = await guardarPresupuesto(
      ESTADO_INICIAL_PRESUPUESTO,
      formulario([["Aceite", "1", "100"]], vehiculoAjenoId),
    );
    expect(estado.error).toMatch(/no está vinculado/);
    expect(await cuantos()).toBe(antes);
  });
});

describe("buscar vehículos", () => {
  it.each(["zz-820 aa", "820A", "zoe presu", "ZOÉ"])("encuentra por %j", async (texto) => {
    const patentes = (await buscarVehiculos(texto)).map((r) => r.patente);
    expect(patentes).toContain(PATENTES[0]);
    expect(patentes).not.toContain(PATENTES[1]);
  });

  it.each(["", "   ", "%", "-"])("no devuelve todo con %j", async (texto) => {
    expect(await buscarVehiculos(texto)).toEqual([]);
  });

  it("solo devuelve el par si están vinculados", async () => {
    expect((await obtenerVehiculoDeCliente(clienteId, vehiculoId))?.patente).toBe(PATENTES[0]);
    expect(await obtenerVehiculoDeCliente(clienteId, vehiculoAjenoId)).toBeNull();
    expect(await obtenerVehiculoDeCliente("x", undefined)).toBeNull();
  });
});

describe("acceso", () => {
  it("sin sesión, la acción y las páginas se rechazan y no se guarda nada", async () => {
    const antes = await cuantos();
    vi.mocked(exigirEmpleado).mockRejectedValue(new Error("Sin sesión"));

    await expect(
      guardarPresupuesto(ESTADO_INICIAL_PRESUPUESTO, formulario([["Aceite", "1", "100"]])),
    ).rejects.toThrow("Sin sesión");
    await expect(PaginaPresupuestos()).rejects.toThrow("Sin sesión");
    await expect(PaginaNuevo({ searchParams: Promise.resolve({}) })).rejects.toThrow("Sin sesión");
    await expect(PaginaPresupuesto({ params: Promise.resolve({ id: "x" }) })).rejects.toThrow("Sin sesión");
    expect(await cuantos()).toBe(antes);
  });

  it("la clave pública no lee, escribe ni ejecuta nada", async () => {
    const id = await crearPresupuesto({
      clienteId,
      vehiculoId,
      creadoPor: null,
      items: [{ descripcion: "Testigo", cantidad: "1", precio_unitario: "10" }],
    });
    const item = { presupuesto_id: id, descripcion: "x", cantidad: 1, precio_unitario: 1, orden: 9 };
    const intentos = await Promise.all([
      publica.from("presupuestos").select("*"),
      publica.from("presupuesto_items").select("*"),
      publica.from("presupuestos_resumen").select("*"),
      publica.from("presupuestos").insert({ cliente_id: clienteId, vehiculo_id: vehiculoId }),
      publica.from("presupuesto_items").insert(item),
      publica.from("presupuesto_items").update({ precio_unitario: 1 }).eq("presupuesto_id", id),
      publica.from("presupuestos").delete().eq("id", id),
      publica.rpc("buscar_vehiculos", { p_texto: PATENTES[0] }),
      publica.rpc("crear_presupuesto", { p_cliente_id: clienteId, p_vehiculo_id: vehiculoId, p_creado_por: null, p_items: [item] }),
    ]);
    expect(intentos.map((r) => r.error?.code)).toEqual(Array(9).fill("42501"));
    expect((await obtenerPresupuesto(id))?.total).toBe(10);
  });
});
