// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import PaginaExpediente from "../app/clientes/[id]/page";
import PaginaClientes from "../app/clientes/page";
import { obtenerExpediente } from "../lib/expediente";
import { registrarClienteYVehiculo } from "../lib/registro";
import { ingresarServis, obtenerServis } from "../lib/servis";
import { agregarItem, marcarItem } from "../lib/servis-trabajo";
import { exigirEmpleado } from "../lib/sesion";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (d: string) => { throw new Error(`REDIRECT ${d}`); },
  notFound: () => { throw new Error("NOT_FOUND"); },
}));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const TELEFONOS = ["1199009001", "1199009002"];
const PATENTES = ["ZZ890AA", "ZZ890BB"];
const MECANICO = "Mecánico expediente 890";
let ana: string, beto: string;

async function limpiar() {
  const { data, error } = await servidor.from("clientes").select("id").in("telefono", TELEFONOS);
  if (error) throw error;
  const ids = data.map((c) => c.id);
  for (const r of [
    await servidor.from("servis").delete().in("cliente_id", ids),
    await servidor.from("clientes").delete().in("id", ids),
    await servidor.from("vehiculos").delete().in("patente", PATENTES),
    await servidor.from("empleados").delete().eq("nombre", MECANICO),
  ]) if (r.error) throw r.error;
}

beforeAll(async () => {
  vi.mocked(exigirEmpleado).mockResolvedValue({ empleadoId: "x", nombre: "X", rol: "empleado" });
  await limpiar();
  const base = { marca: "Ford", modelo: "Ka", consentimiento: true };
  const a = await registrarClienteYVehiculo({ ...base, nombre: "Ana Expediente", telefono: TELEFONOS[0], patente: PATENTES[0] });
  const b = await registrarClienteYVehiculo({ ...base, nombre: "Beto Expediente", telefono: TELEFONOS[1], patente: PATENTES[1] });
  [ana, beto] = [a.cliente.id, b.cliente.id];
  // El auto de Beto también es de Ana.
  await servidor.from("clientes_vehiculos").insert({ cliente_id: ana, vehiculo_id: b.vehiculo.id });
  const { data, error } = await servidor.from("empleados").insert({ nombre: MECANICO, rol: "empleado" }).select("id").single();
  if (error) throw error;
  for (const [clienteId, vehiculoId, trabajo] of [
    [ana, a.vehiculo.id, "Filtro de Ana"],
    [beto, b.vehiculo.id, "Trabajo de Beto"],
  ]) {
    const id = await ingresarServis({
      clienteId, vehiculoId, presupuestoId: null, mecanicoId: data.id,
      listoEstimado: new Date("2099-01-01T12:00:00Z"), creadoPor: null,
    });
    await agregarItem(id, "filtro", { descripcion: trabajo, cantidad: "1.00", precio_unitario: "100.00" });
    await agregarItem(id, "mantenimiento", { descripcion: "Pendiente", cantidad: "1.00", precio_unitario: "0.00" });
    await marcarItem(id, (await obtenerServis(id))!.detalle[0].id, true);
  }
});
afterEach(cleanup);
afterAll(limpiar);

describe("expediente", () => {
  it("muestra cada vehículo con lo que se le hizo", async () => {
    render(await PaginaExpediente({ params: Promise.resolve({ id: ana }) }));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Ana Expediente");
    const auto = within(screen.getByRole("region", { name: PATENTES[0] }));
    expect(auto.getByText("Filtro de Ana")).toBeTruthy();
    expect(auto.getByText("Pendiente (pendiente)")).toBeTruthy();
  });

  it("en un vehículo compartido no muestra los servis de la otra persona", async () => {
    const compartido = (await obtenerExpediente(ana))!.vehiculos.find((v) => v.patente === PATENTES[1])!;
    expect(compartido.servis).toEqual([]);
    expect((await obtenerExpediente(beto))!.vehiculos[0].servis).toHaveLength(1);
  });

  it("el buscador lleva al expediente y un cliente inexistente no se encuentra", async () => {
    await expect(PaginaClientes({ searchParams: Promise.resolve({ cliente: ana }) })).rejects.toThrow(`REDIRECT /clientes/${ana}`);
    for (const id of ["cualquiera", crypto.randomUUID()]) {
      await expect(PaginaExpediente({ params: Promise.resolve({ id }) })).rejects.toThrow("NOT_FOUND");
    }
  });

  it("sin sesión no se ve", async () => {
    vi.mocked(exigirEmpleado).mockRejectedValue(new Error("REDIRECT /login"));
    await expect(PaginaExpediente({ params: Promise.resolve({ id: ana }) })).rejects.toThrow("REDIRECT /login");
    await expect(PaginaClientes({ searchParams: Promise.resolve({}) })).rejects.toThrow("REDIRECT /login");
  });
});
