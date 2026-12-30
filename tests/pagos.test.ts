import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cambiarServis, cobrarDesdeFormulario } from "../app/servis/actions";
import { obtenerPago } from "../lib/pagos";
import { registrarClienteYVehiculo } from "../lib/registro";
import { ingresarServis, obtenerServis } from "../lib/servis";
import { agregarItem, marcarItem, terminarServis } from "../lib/servis-trabajo";
import { exigirEmpleado } from "../lib/sesion";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const publica = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);
const TELEFONO = "1199007001";
const PATENTE = "ZZ870AA";
const MECANICO = "Mecánico pagos 870";
let cliente: string, vehiculo: string, mecanico: string, id: string;

async function borrarServis() {
  const { data, error } = await servidor.from("servis").select("id, clientes!inner(telefono)").eq("clientes.telefono", TELEFONO);
  if (error) throw error;
  const ids = data.map((s) => s.id);
  for (const r of [
    await servidor.from("pagos").delete().in("servis_id", ids),
    await servidor.from("servis").delete().in("id", ids),
  ]) if (r.error) throw r.error;
}
async function limpiar() {
  await borrarServis();
  for (const r of [
    await servidor.from("clientes").delete().eq("telefono", TELEFONO),
    await servidor.from("vehiculos").delete().eq("patente", PATENTE),
    await servidor.from("empleados").delete().eq("nombre", MECANICO),
  ]) if (r.error) throw r.error;
}

const ingresar = () =>
  ingresarServis({
    clienteId: cliente, vehiculoId: vehiculo, presupuestoId: null, mecanicoId: mecanico,
    listoEstimado: new Date("2099-01-01T12:00:00Z"), creadoPor: null,
  });

function cobrar(cambios: Record<string, string> = {}) {
  const f = new FormData();
  for (const [k, v] of Object.entries({ servis_id: id, total: "3000.30", medio: "efectivo", ...cambios })) f.set(k, v);
  return cobrarDesdeFormulario({ error: null, medio: "" }, f);
}

beforeAll(async () => {
  await limpiar();
  const alta = await registrarClienteYVehiculo({
    nombre: "Pago Prueba", telefono: TELEFONO, patente: PATENTE, marca: "Fiat", modelo: "Uno", consentimiento: true,
  });
  [cliente, vehiculo] = [alta.cliente.id, alta.vehiculo.id];
  const { data, error } = await servidor.from("empleados").insert({ nombre: MECANICO, rol: "empleado" }).select("id").single();
  if (error) throw error;
  mecanico = data.id;
});

beforeEach(async () => {
  vi.mocked(exigirEmpleado).mockResolvedValue({ empleadoId: mecanico, nombre: "X", rol: "empleado" });
  await borrarServis();
  id = await ingresar();
  await agregarItem(id, "mantenimiento", { descripcion: "Aceite", cantidad: "3.00", precio_unitario: "1000.10" });
  await marcarItem(id, (await obtenerServis(id))!.detalle[0].id, true);
  await terminarServis(id);
});
afterAll(limpiar);

describe("cobrar y entregar", () => {
  it("guarda el pago con el total de la base y cierra el servis", async () => {
    expect(await cobrar({ medio: "transferencia" })).toEqual({ error: null, medio: "" });
    expect(await obtenerPago(id)).toMatchObject({ monto: 3000.3, medio: "transferencia" });
    expect((await obtenerServis(id))!.estado).toBe("entregado");

    const f = new FormData();
    f.set("servis_id", id);
    f.set("accion", "reabrir");
    expect(await cambiarServis(null, f)).toBe("Solo se puede reabrir un servis listo y sin entregar.");
    await expect(ingresar()).resolves.toBeTruthy(); // ya puede volver al taller
  });

  it("dos cobros a la vez cobran una sola vez", async () => {
    const errores = (await Promise.all([cobrar(), cobrar()])).map((r) => r.error);
    expect(errores.sort()).toEqual([null, "Ese servis ya se cobró y se entregó."].sort());
    const { count } = await servidor.from("pagos").select("id", { count: "exact", head: true }).eq("servis_id", id);
    expect(count).toBe(1);
  });

  it("rechaza medio inválido, total distinto y servis sin terminar", async () => {
    expect((await cobrar({ medio: "cheque" })).error).toBe("Elegí el medio de pago.");
    expect((await cobrar({ total: "1.00" })).error).toBe("El total cambió. Revisalo antes de cobrar.");
    expect((await cobrar({ total: "gratis" })).error).toMatch(/No pudimos leer/);
    await servidor.from("servis").update({ estado: "en_curso" }).eq("id", id);
    expect((await cobrar()).error).toBe("Terminá el servis antes de cobrarlo.");
    expect(await obtenerPago(id)).toBeNull();
  });

  it("sin sesión o con la clave pública no se cobra", async () => {
    const { error } = await publica.rpc("cobrar_y_entregar", {
      p_servis_id: id, p_total: 3000.3, p_medio: "efectivo", p_cobrado_por: null,
    });
    expect(error).not.toBeNull();
    vi.mocked(exigirEmpleado).mockRejectedValue(new Error("REDIRECT /login"));
    await expect(cobrar()).rejects.toThrow("REDIRECT /login");
    expect(await obtenerPago(id)).toBeNull();
    const lectura = await publica.from("pagos").select("*");
    expect(lectura.error ? [] : lectura.data).toEqual([]);
  });
});
