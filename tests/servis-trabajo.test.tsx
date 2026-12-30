// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { agregarItemDesdeFormulario, cambiarServis } from "../app/servis/actions";
import { ListaServis } from "../components/lista-servis";
import { TrabajosServis } from "../components/trabajos-servis";
import { registrarClienteYVehiculo } from "../lib/registro";
import { ingresarServis, obtenerServis } from "../lib/servis";
import { listarServisEnTaller, type EstadoItem } from "../lib/servis-trabajo";
import { exigirEmpleado } from "../lib/sesion";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const publica = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);
const TELEFONO = "1199005001";
const PATENTE = "ZZ850AA";
const MECANICO = "Mecánico trabajo 850";
const INICIAL: EstadoItem = {
  error: null,
  errores: {},
  valores: { tipo: "", descripcion: "", cantidad: "", precio: "" },
};

let cliente: string, vehiculo: string, mecanico: string, id: string;

async function limpiar() {
  const { data, error } = await servidor.from("clientes").select("id").eq("telefono", TELEFONO);
  if (error) throw error;
  const ids = data.map((c) => c.id);
  for (const r of [
    await servidor.from("servis").delete().in("cliente_id", ids),
    await servidor.from("clientes").delete().in("id", ids),
    await servidor.from("vehiculos").delete().eq("patente", PATENTE),
    await servidor.from("empleados").delete().eq("nombre", MECANICO),
  ]) if (r.error) throw r.error;
}

function datos(campos: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries({ servis_id: id, ...campos })) f.set(k, v);
  return f;
}
const agregar = (descripcion: string, tipo = "mantenimiento", precio = "1.000,50", cantidad = "2") =>
  agregarItemDesdeFormulario(INICIAL, datos({ tipo, descripcion, precio, cantidad }));
const accion = (nombre: string, item_id = "") => cambiarServis(null, datos({ accion: nombre, item_id }));
const items = async () => (await obtenerServis(id))!.detalle;

beforeAll(async () => {
  await limpiar();
  const alta = await registrarClienteYVehiculo({
    nombre: "Carla Trabajo", telefono: TELEFONO, patente: PATENTE, marca: "Fiat", modelo: "Uno", consentimiento: true,
  });
  [cliente, vehiculo] = [alta.cliente.id, alta.vehiculo.id];
  const { data, error } = await servidor
    .from("empleados").insert({ nombre: MECANICO, rol: "empleado" }).select("id").single();
  if (error) throw error;
  mecanico = data.id;
});

beforeEach(async () => {
  vi.mocked(exigirEmpleado).mockResolvedValue({ empleadoId: mecanico, nombre: "X", rol: "empleado" });
  await servidor.from("servis").delete().eq("cliente_id", cliente);
  id = await ingresarServis({
    clienteId: cliente, vehiculoId: vehiculo, presupuestoId: null, mecanicoId: mecanico,
    listoEstimado: new Date("2099-01-01T12:00:00Z"), creadoPor: null,
  });
});
afterEach(cleanup);
afterAll(limpiar);

describe("trabajo del servis", () => {
  it("registra mantenimiento y filtros, muestra qué falta y termina cuando está todo hecho", async () => {
    expect(await accion("terminar")).toBe("Cargá al menos un trabajo antes de terminar.");
    await agregar("Cambio de aceite");
    await agregar("Filtro de aceite", "filtro", "500", "1");
    const [aceite, filtro] = await items();
    expect([aceite.tipo, filtro.tipo]).toEqual(["mantenimiento", "filtro"]);
    expect((await obtenerServis(id))!.total).toBe(2501);

    expect(await accion("hecho", aceite.id)).toBeNull();
    expect(await accion("terminar")).toBe("Todavía hay trabajos sin hacer.");
    expect((await listarServisEnTaller()).find((s) => s.id === id)).toMatchObject({ items: 2, pendientes: 1 });

    expect(await accion("hecho", filtro.id)).toBeNull();
    expect(await accion("terminar")).toBeNull();
    expect((await obtenerServis(id))!.estado).toBe("terminado");
  });

  it("terminado no se modifica hasta reabrirlo", async () => {
    await agregar("Bujías");
    const [bujias] = await items();
    await accion("hecho", bujias.id);
    await accion("terminar");
    const aviso = "Ese servis ya no está en curso.";
    expect((await agregar("Otro")).error).toBe(aviso);
    expect(await accion("quitar", bujias.id)).toBe(aviso);
    expect(await accion("pendiente", bujias.id)).toBe(aviso);
    expect(await items()).toHaveLength(1);

    expect(await accion("reabrir")).toBeNull();
    expect(await accion("quitar", bujias.id)).toBeNull();
    expect(await items()).toEqual([]);
  });

  it("al agregar a la vez conserva todos los trabajos", async () => {
    await Promise.all(["A", "B", "C", "D"].map((d) => agregar(d)));
    expect((await items()).map((i) => i.descripcion).sort()).toEqual(["A", "B", "C", "D"]);
  });

  it("un trabajo inválido no se guarda", async () => {
    const estado = await agregar(" ", "filtro", "abc", "0");
    expect(Object.keys(estado.errores).sort()).toEqual(["cantidad", "descripcion", "precio"]);
    expect((await agregar("X", "otro")).error).toMatch(/No pudimos leer/);
    expect(await accion("inventada")).toMatch(/No pudimos leer/);
    expect(await items()).toEqual([]);
  });

  it("sin sesión y con la clave pública no cambia nada", async () => {
    const { error } = await publica.rpc("terminar_servis", { p_servis_id: id });
    expect(error).not.toBeNull();
    vi.mocked(exigirEmpleado).mockRejectedValue(new Error("REDIRECT /login"));
    await expect(agregar("X")).rejects.toThrow("REDIRECT /login");
    await expect(accion("terminar")).rejects.toThrow("REDIRECT /login");
    expect(await items()).toEqual([]);
  });
});

describe("pantallas", () => {
  it("los botones de la ficha mandan la acción correcta", async () => {
    await agregar("Bujías");
    const servis = (await obtenerServis(id))!;
    render(<TrabajosServis servis={servis} cambiar={cambiarServis} agregar={agregarItemDesdeFormulario} />);
    fireEvent.click(screen.getByRole("button", { name: "Terminar servis" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Todavía hay trabajos sin hacer.");
    fireEvent.click(screen.getByRole("button", { name: "Marcar hecho: Bujías" }));
    await waitFor(async () => expect((await items())[0].hecho).toBe(true));
  });

  it("la lista separa en curso de listos y marca los atrasados", async () => {
    const base = (await obtenerServis(id))!;
    render(
      await ListaServis({
        ahora: new Date("2099-06-01T00:00:00Z"),
        servis: [base, { ...base, id: "otro", estado: "terminado" }],
      }),
    );
    expect(screen.getByText("En curso (1)")).toBeTruthy();
    expect(screen.getByText("Listos para retirar (1)")).toBeTruthy();
    expect(screen.getAllByText("Atrasado")).toHaveLength(1);
  });
});
