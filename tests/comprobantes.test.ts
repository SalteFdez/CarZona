import { createClient } from "@supabase/supabase-js";
import { PDFDocument } from "pdf-lib";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "../app/comprobantes/[id]/pdf/route";
import { definirDesdeFormulario } from "../app/comprobantes/actions";
import { comprobanteDe } from "../lib/comprobantes";
import { cobrarYEntregar } from "../lib/pagos";
import { DocumentoPdf } from "../lib/pdf";
import { registrarClienteYVehiculo } from "../lib/registro";
import { ingresarServis, obtenerServis } from "../lib/servis";
import { agregarItem, marcarItem, terminarServis } from "../lib/servis-trabajo";
import { exigirAdmin } from "../lib/sesion";
import { registrarVenta } from "../lib/ventas";

vi.mock("../lib/sesion", () => ({ exigirAdmin: vi.fn(), exigirEmpleado: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const publica = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);
const TELEFONO = "1199010001";
const PATENTE = "ZZ910AA";
const MECANICO = "Mecánico comprobantes 910";
const PRODUCTO = "Producto comprobantes 910 ñ 🚗";
let servis: string, ventas: string[];

const revisar = (...rs: { error: unknown }[]) => { for (const r of rs) if (r.error) throw r.error; };

async function limpiar() {
  const { data: s, error } = await servidor.from("servis").select("id, clientes!inner(telefono)").eq("clientes.telefono", TELEFONO);
  const { data: v, error: e2 } = await servidor.from("venta_items").select("venta_id").eq("descripcion", PRODUCTO);
  revisar({ error }, { error: e2 });
  const ids = s!.map((x) => x.id), idsVenta = v!.map((x) => x.venta_id);
  revisar(
    await servidor.from("comprobantes").delete().in("servis_id", ids),
    await servidor.from("comprobantes").delete().in("venta_id", idsVenta),
    await servidor.from("ventas").delete().in("id", idsVenta),
    await servidor.from("pagos").delete().in("servis_id", ids),
    await servidor.from("servis").delete().in("id", ids),
    await servidor.from("clientes").delete().eq("telefono", TELEFONO),
    await servidor.from("vehiculos").delete().eq("patente", PATENTE),
    await servidor.from("empleados").delete().eq("nombre", MECANICO),
  );
}

function definir(campos: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return definirDesdeFormulario(null, f);
}
const pdf = (id: string) => GET(new Request("http://x"), { params: Promise.resolve({ id }) });

beforeAll(async () => {
  await limpiar();
  const alta = await registrarClienteYVehiculo({
    nombre: "Comprobante Prueba", telefono: TELEFONO, patente: PATENTE, marca: "Fiat", modelo: "Uno", consentimiento: true,
  });
  const { data, error } = await servidor.from("empleados").insert({ nombre: MECANICO, rol: "admin" }).select("id").single();
  revisar({ error });
  vi.mocked(exigirAdmin).mockResolvedValue({ empleadoId: data!.id, nombre: "X", rol: "admin" });
  servis = await ingresarServis({
    clienteId: alta.cliente.id, vehiculoId: alta.vehiculo.id, presupuestoId: null, mecanicoId: data!.id,
    listoEstimado: new Date("2099-01-01T12:00:00Z"), creadoPor: null,
  });
  await agregarItem(servis, "filtro", { descripcion: "Filtro", cantidad: "1.00", precio_unitario: "100.00" });
  await marcarItem(servis, (await obtenerServis(servis))!.detalle[0].id, true);
  await terminarServis(servis);
  ventas = await Promise.all([1, 2, 3].map(() =>
    registrarVenta({
      clave: crypto.randomUUID(), vendidoPor: null, medio: "efectivo",
      items: [{ descripcion: PRODUCTO, cantidad: "2.00", precio_unitario: "50.00" }],
    }),
  ));
});
beforeEach(async () => {
  revisar(await servidor.from("comprobantes").delete().in("venta_id", ventas));
});
afterAll(limpiar);

describe("comprobantes", () => {
  it("un servis solo tiene comprobante después de cobrado y entregado", async () => {
    expect(await definir({ tipo: "X", servis_id: servis })).toMatch(/cobrado y entregado/);
    await cobrarYEntregar({ servisId: servis, total: "100.00", medio: "efectivo", cobradoPor: null });
    expect(await definir({ tipo: "X", servis_id: servis })).toBeNull();
    const comprobante = (await comprobanteDe({ servisId: servis }))!;

    const respuesta = await pdf(comprobante.id);
    expect(respuesta.headers.get("content-type")).toBe("application/pdf");
    const documento = await PDFDocument.load(await respuesta.arrayBuffer());
    expect(documento.getTitle()).toBe(`Comprobante X-${String(comprobante.numero).padStart(8, "0")}`);
  });

  it("numera sin repetir ni saltear, aun a la vez, y repetir no emite otro", async () => {
    await Promise.all(ventas.map((venta_id) => definir({ tipo: "X", venta_id })));
    const numeros = (await Promise.all(ventas.map((ventaId) => comprobanteDe({ ventaId })))).map((c) => c!.numero!);
    const orden = numeros.toSorted((a, b) => a - b);
    expect(orden).toEqual([orden[0], orden[0] + 1, orden[0] + 2]);
    expect(await definir({ tipo: "X", venta_id: ventas[0] })).toBeNull();
    expect((await comprobanteDe({ ventaId: ventas[0] }))!.numero).toBe(numeros[0]);
    expect(await definir({ tipo: "ARCA", venta_id: ventas[0] })).toBe("Ya tiene un comprobante X emitido.");
  });

  it("la marca de ARCA no tiene número ni PDF y se puede cambiar por una X", async () => {
    const operacion = { ventaId: ventas[0] };
    expect(await definir({ tipo: "ARCA", venta_id: ventas[0] })).toBeNull();
    const marca = (await comprobanteDe(operacion))!;
    expect(marca).toMatchObject({ tipo: "ARCA", numero: null });
    expect((await pdf(marca.id)).status).toBe(404);
    await definir({ tipo: "X", venta_id: ventas[0] });
    expect((await comprobanteDe(operacion))!.numero).toBeGreaterThan(0);
  });

  it("quien no es admin no emite ni descarga", async () => {
    await definir({ tipo: "X", venta_id: ventas[0] });
    const { id } = (await comprobanteDe({ ventaId: ventas[0] }))!;
    const { error } = await publica.rpc("definir_comprobante", {
      p_tipo: "X", p_servis_id: null, p_venta_id: ventas[1], p_emitido_por: null,
    });
    expect(error).not.toBeNull();
    vi.mocked(exigirAdmin).mockRejectedValueOnce(new Error("REDIRECT /")).mockRejectedValueOnce(new Error("REDIRECT /"));
    await expect(definir({ tipo: "X", venta_id: ventas[1] })).rejects.toThrow("REDIRECT /");
    await expect(pdf(id)).rejects.toThrow("REDIRECT /");
    expect(await comprobanteDe({ ventaId: ventas[1] })).toBeNull();
  });

  it("un documento largo sigue en otra página", async () => {
    const documento = await DocumentoPdf.crear("Largo");
    for (let i = 0; i < 90; i++) documento.texto(`Renglón ${i} ${"palabra".repeat(20)}`);
    expect((await PDFDocument.load(await documento.bytes())).getPageCount()).toBeGreaterThan(1);
  });
});
