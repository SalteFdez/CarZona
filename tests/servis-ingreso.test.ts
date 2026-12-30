import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ingresarDesdeFormulario } from "../app/servis/actions";
import { leerFechaYHora } from "../lib/fechas";
import { crearPresupuesto } from "../lib/presupuestos";
import { registrarClienteYVehiculo } from "../lib/registro";
import { obtenerServis, presupuestosDisponibles } from "../lib/servis";
import { ingresoInicial, validarIngreso } from "../lib/servis-formulario";
import { exigirEmpleado } from "../lib/sesion";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Error(`REDIRECT ${destino}`);
  },
}));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const publica = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);

const TELEFONOS = ["1199004001", "1199004002"];
const PATENTES = ["ZZ840AA", "ZZ840BB"];
const EMPLEADOS = ["Mecánico ingreso 840", "Mecánico inactivo 840"];
const LISTO = "2099-03-15T17:30";

let cliente: string, vehiculo: string, otroCliente: string, otroVehiculo: string;
let mecanico: string, inactivo: string, presupuesto: string;

async function exigir<T extends { error: unknown }>(consulta: PromiseLike<T>): Promise<T> {
  const resultado = await consulta;
  if (resultado.error) throw resultado.error;
  return resultado;
}

async function limpiar() {
  const { data } = await exigir(servidor.from("clientes").select("id").in("telefono", TELEFONOS));
  const ids = data!.map((c) => c.id);
  await exigir(servidor.from("servis").delete().in("cliente_id", ids));
  await exigir(servidor.from("presupuestos").delete().in("cliente_id", ids));
  await exigir(servidor.from("clientes").delete().in("id", ids));
  await exigir(servidor.from("vehiculos").delete().in("patente", PATENTES));
  await exigir(servidor.from("empleados").delete().in("nombre", EMPLEADOS));
}

function formulario(cambios: Record<string, string> = {}): FormData {
  const datos = new FormData();
  const campos = { cliente_id: cliente, vehiculo_id: vehiculo, presupuesto: "", mecanico, listo: LISTO, ...cambios };
  for (const [campo, valor] of Object.entries(campos)) datos.set(campo, valor);
  return datos;
}

const ingresar = (cambios?: Record<string, string>) =>
  ingresarDesdeFormulario(ingresoInicial(), formulario(cambios));

async function ingresarBien(cambios?: Record<string, string>): Promise<string> {
  const error = await ingresar(cambios).then(
    (estado) => new Error(`no ingresó: ${JSON.stringify(estado)}`),
    (e: Error) => e,
  );
  expect(error.message).toMatch(/^REDIRECT \/servis\//);
  return error.message.split("/").pop()!;
}

async function cuantos() {
  const { count } = await exigir(
    servidor.from("servis").select("id", { count: "exact", head: true }).in("cliente_id", [cliente, otroCliente]),
  );
  return count;
}

beforeAll(async () => {
  await limpiar();
  const base = { marca: "Ford", modelo: "Ka", consentimiento: true };
  const uno = await registrarClienteYVehiculo({ ...base, nombre: "Ana Ingreso", telefono: TELEFONOS[0], patente: PATENTES[0] });
  const dos = await registrarClienteYVehiculo({ ...base, nombre: "Beto Ingreso", telefono: TELEFONOS[1], patente: PATENTES[1] });
  [cliente, vehiculo, otroCliente, otroVehiculo] = [uno.cliente.id, uno.vehiculo.id, dos.cliente.id, dos.vehiculo.id];
  const { data } = await exigir(
    servidor.from("empleados").insert([
      { nombre: EMPLEADOS[0], rol: "empleado", activo: true },
      { nombre: EMPLEADOS[1], rol: "empleado", activo: false },
    ]).select("id, activo"),
  );
  mecanico = data!.find((e) => e.activo)!.id;
  inactivo = data!.find((e) => !e.activo)!.id;
});

beforeEach(async () => {
  vi.mocked(exigirEmpleado).mockResolvedValue({ empleadoId: mecanico, nombre: "X", rol: "empleado" });
  await exigir(servidor.from("servis").delete().in("cliente_id", [cliente, otroCliente]));
  await exigir(servidor.from("presupuestos").delete().in("cliente_id", [cliente, otroCliente]));
  presupuesto = await crearPresupuesto({
    clienteId: cliente,
    vehiculoId: vehiculo,
    creadoPor: null,
    items: [
      { descripcion: "Cambio de aceite", cantidad: "1.50", precio_unitario: "1000.10" },
      { descripcion: "Filtro de aire", cantidad: "1.00", precio_unitario: "500.00" },
    ],
  });
});

afterAll(limpiar);

describe("ingresar a servis", () => {
  it("sin presupuesto: guarda mecánico y hora estimada de Argentina", async () => {
    const servis = await obtenerServis(await ingresarBien());
    expect(servis).toMatchObject({
      estado: "en_curso",
      patente: PATENTES[0],
      mecanicoNombre: EMPLEADOS[0],
      detalle: [],
      total: 0,
    });
    expect(new Date(servis!.listoEstimado).toISOString()).toBe("2099-03-15T20:30:00.000Z");
  });

  it("con presupuesto: copia los ítems y el presupuesto deja de estar disponible", async () => {
    expect((await presupuestosDisponibles(cliente, vehiculo)).map((p) => p.id)).toEqual([presupuesto]);
    const servis = await obtenerServis(await ingresarBien({ presupuesto }));
    expect(servis!.detalle.map((i) => [i.tipo, i.descripcion, i.subtotal, i.hecho])).toEqual([
      ["mantenimiento", "Cambio de aceite", 1500.15, false],
      ["filtro", "Filtro de aire", 500, false],
    ]);
    expect(servis!.total).toBe(2000.15);
    expect(await presupuestosDisponibles(cliente, vehiculo)).toEqual([]);
  });

  it("no ingresa dos veces el mismo vehículo, ni con dos pedidos a la vez", async () => {
    const resultados = await Promise.allSettled([ingresar(), ingresar()]);
    const avisos = resultados.flatMap((r) => (r.status === "fulfilled" ? [r.value.error] : []));
    expect(avisos).toEqual(["Ese vehículo ya está en el taller."]);
    expect(await cuantos()).toBe(1);
  });

  it("no reutiliza un presupuesto", async () => {
    const id = await ingresarBien({ presupuesto });
    await exigir(servidor.from("servis").update({ estado: "entregado" }).eq("id", id));
    expect((await ingresar({ presupuesto })).error).toBe("Ese presupuesto ya se usó en un servis.");
  });

  it("rechaza vehículo ajeno, presupuesto ajeno y mecánico sin acceso, sin guardar nada", async () => {
    expect((await ingresar({ vehiculo_id: otroVehiculo })).error).toBe("Ese vehículo no está vinculado a ese cliente.");
    expect(
      (await ingresar({ cliente_id: otroCliente, vehiculo_id: otroVehiculo, presupuesto })).error,
    ).toBe("Ese presupuesto es de otro cliente o vehículo.");
    expect((await ingresar({ mecanico: inactivo })).error).toBe("Elegí un mecánico con acceso activo.");
    expect((await ingresar({ mecanico: "cualquiera" })).error).toMatch(/No pudimos leer/);
    expect(await cuantos()).toBe(0);
  });

  it("marca lo que falta y conserva lo cargado", async () => {
    const estado = await ingresar({ mecanico: "", listo: "2001-01-01T10:00", presupuesto });
    expect(estado.errores).toEqual({ mecanico: "Elegí el mecánico.", listo: "Esa fecha ya pasó." });
    expect(estado.valores.presupuesto).toBe(presupuesto);
    expect(validarIngreso({ presupuesto: "", mecanico: "x", listo: "" }).errores.listo).toMatch(/Indicá/);
    expect(leerFechaYHora("2027-02-31T10:00")).toBeNull();
  });

  it("sin sesión no guarda nada", async () => {
    vi.mocked(exigirEmpleado).mockRejectedValue(new Error("REDIRECT /login"));
    await expect(ingresar()).rejects.toThrow("REDIRECT /login");
    expect(await cuantos()).toBe(0);
  });

  it("la clave pública no accede", async () => {
    const id = await ingresarBien({ presupuesto });
    for (const tabla of ["servis", "servis_items", "servis_resumen"]) {
      const { data, error } = await publica.from(tabla).select("*");
      expect(error ? [] : data).toEqual([]);
    }
    await publica.from("servis").update({ estado: "entregado" }).eq("id", id);
    expect((await obtenerServis(id))!.estado).toBe("en_curso");
    const { error } = await publica.rpc("ingresar_servis", {
      p_cliente_id: otroCliente, p_vehiculo_id: otroVehiculo, p_presupuesto_id: null,
      p_mecanico_id: mecanico, p_listo_estimado_at: "2099-01-01T00:00:00Z", p_creado_por: null,
    });
    expect(error).not.toBeNull();
  });
});
