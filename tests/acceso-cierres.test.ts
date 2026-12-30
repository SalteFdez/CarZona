import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { cerrarDesdeFormulario } from "../app/caja/actions";
import PaginaCaja from "../app/caja/page";
import { GET as pdfCaja } from "../app/caja/pdf/route";
import PaginaCierresEmpleados from "../app/cierres/empleados/page";
import { GET as pdfEmpleados } from "../app/cierres/empleados/pdf/route";
import PaginaCierres from "../app/cierres/page";
import { GET as pdfTaller } from "../app/cierres/pdf/route";
import { iniciarSesion } from "../app/login/actions";
import { LOGIN_INICIAL } from "../lib/acceso";
import { crearEmpleado } from "../lib/empleados";

// Con el guard y la sesión reales, a diferencia de los otros tests de cierres.
const navegador = vi.hoisted(() => new Map<string, string>());
vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...navegador].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void (value === "" ? navegador.delete(name) : navegador.set(name, value)),
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Error(`REDIRECT ${destino}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const servidor = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const EMAIL = "empleado@cierres.prueba.test";
const CONTRASENA = "clave-de-prueba-1";

async function limpiar() {
  const { data, error } = await servidor.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  for (const usuario of data.users.filter((u) => u.email === EMAIL)) {
    await servidor.from("empleados").delete().eq("user_id", usuario.id);
    await servidor.auth.admin.deleteUser(usuario.id);
  }
}
beforeAll(async () => {
  await limpiar();
  await crearEmpleado({ nombre: "Empleado de cierres", email: EMAIL, contrasena: CONTRASENA, rol: "empleado" });
});
afterAll(limpiar);

const pedido = () => new Request("http://x/pdf?tipo=mes&dia=2020-08-10");
const parametros = { searchParams: Promise.resolve({ dia: "2020-08-10" }) };
const entradas: [string, () => Promise<unknown>][] = [
  ["/caja", () => PaginaCaja(parametros)],
  ["/cierres", () => PaginaCierres(parametros)],
  ["/cierres/empleados", () => PaginaCierresEmpleados(parametros)],
  ["PDF de caja", () => pdfCaja(pedido())],
  ["PDF del taller", () => pdfTaller(pedido())],
  ["PDF por empleado", () => pdfEmpleados(pedido())],
  ["cerrar la caja", () => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ dia: "2020-08-10", saldo: "0", contado: "0" })) f.set(k, v);
    return cerrarDesdeFormulario({ guardado: false, error: null, errores: {} }, f);
  }],
];

describe("acceso real a caja y cierres", () => {
  it.each(entradas)("%s: sin sesión va a /login y un empleado vuelve al inicio", async (_nombre, entrar) => {
    navegador.clear();
    await expect(entrar()).rejects.toThrow("REDIRECT /login");

    const f = new FormData();
    f.set("email", EMAIL);
    f.set("contrasena", CONTRASENA);
    await expect(iniciarSesion(LOGIN_INICIAL, f)).rejects.toThrow("REDIRECT /");
    await expect(entrar()).rejects.toThrow(/REDIRECT \/$/);

    const { data } = await servidor.from("cierres_caja").select("dia").eq("dia", "2020-08-10");
    expect(data).toEqual([]);
  });
});
