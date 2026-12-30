// @vitest-environment jsdom
import { createClient } from "@supabase/supabase-js";
import { render } from "@testing-library/react";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { registrarDesdeFormulario } from "../app/actions";
import { registrarConsentimiento } from "../app/servis/actions";
import { AvisoWhatsapp } from "../components/aviso-whatsapp";
import { aceptaWhatsapp } from "../lib/consentimiento";
import { ingresarServis, obtenerServis } from "../lib/servis";
import { exigirEmpleado } from "../lib/sesion";
import { ESTADO_INICIAL } from "../lib/validacion";
import { enlaceWhatsapp, mensajeListo, telefonoWhatsapp } from "../lib/whatsapp";

vi.mock("../lib/sesion", () => ({ exigirEmpleado: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const publica = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!);

describe("teléfono para WhatsApp", () => {
  it.each([
    ["3875123456", "5493875123456"],
    ["0387 15 512-3456", "5493875123456"],
    ["(0387) 15-5123456", "5493875123456"],
    ["+54 9 387 512 3456", "5493875123456"],
    ["+54 387 512 3456", "5493875123456"],
    ["54 9 387 15 512 3456", "5493875123456"],
    ["0054 9 387 5123456", "5493875123456"],
    ["11 5123-4567", "5491151234567"],
    ["011 15 5123 4567", "5491151234567"],
    ["03868 15 412345", "5493868412345"],
    ["3877 15 412345", "5493877412345"],
    ["2302 15 412345", "5492302412345"],
    ["3861 512345", "5493861512345"],
  ])("%s → %s", (escrito, esperado) => {
    expect(telefonoWhatsapp(escrito)).toBe(esperado);
  });

  it.each([
    "", "5123456", "15 512 3456", "387 15 51234", "11 15 512345", "387 512 34567", "387 51234",
    "+1 305 555 1234", "+598 99 123 456", "387 5123456 / 387 5999999", "387 512 3456 casa", "4875123456",
  ])("no adivina con %j", (escrito) => {
    expect(telefonoWhatsapp(escrito)).toBeNull();
  });
});

const datos = { clienteNombre: "Ana & José", marca: "Fiat", modelo: "Uno", patente: "ZZ880AA", total: 1234.5 };

it("el enlace lleva el mensaje con nombre, vehículo, patente y total", () => {
  const url = new URL(enlaceWhatsapp("3875123456", mensajeListo(datos))!);
  expect(url.origin + url.pathname).toBe("https://wa.me/5493875123456");
  const texto = url.searchParams.get("text")!;
  for (const parte of ["Ana & José", "Fiat Uno", "ZZ880AA", "$ 1.234,50"]) expect(texto).toContain(parte);
});

describe("consentimiento", () => {
  const TELEFONO = "1199008801";
  const PATENTES = ["ZZ880AA", "ZZ880AB"];
  const MECANICO = "Mecánico whatsapp 880";
  let mecanico: string;

  async function limpiar() {
    const { data, error } = await servidor.from("clientes").select("id").eq("telefono", TELEFONO);
    if (error) throw error;
    for (const r of [
      await servidor.from("servis").delete().in("cliente_id", data.map((c) => c.id)),
      await servidor.from("clientes").delete().eq("telefono", TELEFONO),
      await servidor.from("vehiculos").delete().in("patente", PATENTES),
      await servidor.from("empleados").delete().eq("nombre", MECANICO),
    ]) if (r.error) throw r.error;
  }

  async function registrar(patente: string, whatsapp: boolean) {
    const f = new FormData();
    const campos = { nombre: "Wasap Prueba", telefono: TELEFONO, patente, marca: "Fiat", modelo: "Uno", consentimiento: "on" };
    for (const [k, v] of Object.entries(campos)) f.set(k, v);
    if (whatsapp) f.set("consentimiento_whatsapp", "on");
    const estado = await registrarDesdeFormulario(ESTADO_INICIAL, f);
    expect(estado.errores).toEqual({});
    return estado.confirmacion!;
  }

  beforeAll(async () => {
    await limpiar();
    const { data, error } = await servidor.from("empleados").insert({ nombre: MECANICO, rol: "empleado" }).select("id").single();
    if (error) throw error;
    mecanico = data.id;
  });
  beforeEach(() => {
    vi.mocked(exigirEmpleado).mockResolvedValue({ empleadoId: mecanico, nombre: "X", rol: "empleado" });
  });
  afterAll(limpiar);

  it("es opcional al registrar, y sin él no hay enlace hasta que se registra desde el servis", async () => {
    const con = await registrar(PATENTES[0], true);
    expect(await aceptaWhatsapp(con.cliente.id)).toBe(true);
    const sin = await registrar(PATENTES[1], false);
    expect(await aceptaWhatsapp(sin.cliente.id)).toBe(false);

    const id = await ingresarServis({
      clienteId: sin.cliente.id, vehiculoId: sin.vehiculo.id, presupuestoId: null, mecanicoId: mecanico,
      listoEstimado: new Date("2099-01-01T12:00:00Z"), creadoPor: null,
    });
    const servis = (await obtenerServis(id))!;
    const pantalla = (acepta: boolean, telefono = servis.clienteTelefono) =>
      render(
        <AvisoWhatsapp servis={{ ...servis, clienteTelefono: telefono }} acepta={acepta} registrar={async () => {}} />,
      ).container.innerHTML;
    expect(pantalla(false)).not.toContain("wa.me");
    expect(pantalla(false)).toContain("Falta el consentimiento");
    expect(pantalla(true)).toContain("https://wa.me/5491199008801?");
    expect(pantalla(true, "5123456")).not.toContain("wa.me");
    expect(pantalla(true, "5123456")).toContain("revisá el teléfono");

    const f = new FormData();
    f.set("servis_id", id);
    vi.mocked(exigirEmpleado).mockRejectedValueOnce(new Error("REDIRECT /login"));
    await expect(registrarConsentimiento(f)).rejects.toThrow("REDIRECT /login");
    expect(await aceptaWhatsapp(sin.cliente.id)).toBe(false);

    const fecha = async () =>
      (await servidor.from("clientes").select("consentimiento_whatsapp_at").eq("id", sin.cliente.id).single()).data!
        .consentimiento_whatsapp_at;
    await registrarConsentimiento(f);
    const primera = await fecha();
    expect(primera).not.toBeNull();
    await registrarConsentimiento(f);
    expect(await fecha()).toBe(primera);
  });

  it("la clave pública no ejecuta el alta nueva y la firma vieja se resuelve a la única función", async () => {
    const p = { p_nombre: "x", p_telefono: TELEFONO, p_patente: PATENTES[0], p_marca: "x", p_modelo: "x", p_consentimiento: true };
    const r = await Promise.all([
      publica.rpc("registrar_cliente_y_vehiculo", p),
      publica.rpc("registrar_cliente_y_vehiculo", { ...p, p_consentimiento_whatsapp: true }),
      publica.from("clientes").update({ consentimiento_whatsapp_at: null }).eq("telefono", TELEFONO),
    ]);
    expect(r.map((x) => x.error?.code)).toEqual(Array(3).fill("42501"));
  });
});
