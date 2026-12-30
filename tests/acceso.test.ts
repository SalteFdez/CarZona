import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { registrarDesdeFormulario } from "../app/actions";
import { altaEmpleado, cambiarAccesoDesdeFormulario } from "../app/empleados/actions";
import { cerrarSesion, iniciarSesion } from "../app/login/actions";
import { EMPLEADO_INICIAL, LOGIN_INICIAL } from "../lib/acceso";
import { crearEmpleado, type Empleado } from "../lib/empleados";
import { exigirAdmin, exigirEmpleado } from "../lib/sesion";
import { ESTADO_INICIAL } from "../lib/validacion";

// El navegador de la prueba: guarda las cookies que escribe el login real.
const navegador = vi.hoisted(() => new Map<string, string>());

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [...navegador].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => {
      if (value === "") navegador.delete(name);
      else navegador.set(name, value);
    },
  }),
}));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Error(`REDIRECT ${destino}`);
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const servidor = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false } },
);

const DOMINIO = "@acceso.prueba.test";
const CONTRASENA = "clave-de-prueba-1";
let admin: Empleado;
let empleado: Empleado;

async function usuariosDePrueba() {
  const { data, error } = await servidor.auth.admin.listUsers({ perPage: 1000 });
  if (error) throw error;
  return data.users.filter((u) => u.email?.endsWith(DOMINIO));
}

async function limpiar() {
  for (const usuario of await usuariosDePrueba()) {
    await servidor.from("empleados").delete().eq("user_id", usuario.id);
    await servidor.auth.admin.deleteUser(usuario.id);
  }
}

function formulario(campos: Record<string, string>): FormData {
  const datos = new FormData();
  for (const [campo, valor] of Object.entries(campos)) datos.set(campo, valor);
  return datos;
}

function ingresar(email: string, contrasena = CONTRASENA) {
  return iniciarSesion(LOGIN_INICIAL, formulario({ email, contrasena }));
}

beforeAll(async () => {
  await limpiar();
  admin = await crearEmpleado({
    nombre: "Admin de prueba",
    email: `admin${DOMINIO}`,
    contrasena: CONTRASENA,
    rol: "admin",
  });
  empleado = await crearEmpleado({
    nombre: "Empleado de prueba",
    email: `empleado${DOMINIO}`,
    contrasena: CONTRASENA,
    rol: "empleado",
  });
});

beforeEach(async () => {
  navegador.clear();
  await servidor.from("empleados").update({ activo: true }).in("id", [admin.id, empleado.id]);
});

afterAll(limpiar);

describe("sin sesión", () => {
  it("los guards y las acciones mandan a /login", async () => {
    await expect(exigirEmpleado()).rejects.toThrow("REDIRECT /login");
    await expect(exigirAdmin()).rejects.toThrow("REDIRECT /login");
    await expect(
      registrarDesdeFormulario(ESTADO_INICIAL, new FormData()),
    ).rejects.toThrow("REDIRECT /login");
    await expect(altaEmpleado(EMPLEADO_INICIAL, new FormData())).rejects.toThrow(
      "REDIRECT /login",
    );
  });

  it("una cookie inventada no alcanza", async () => {
    await expect(ingresar(`empleado${DOMINIO}`)).rejects.toThrow("REDIRECT /");
    for (const nombre of navegador.keys()) navegador.set(nombre, "base64-e30");
    await expect(exigirEmpleado()).rejects.toThrow("REDIRECT /login");
  });
});

describe("empleado", () => {
  it("ingresa, trabaja y no llega a lo del admin", async () => {
    await expect(ingresar(`empleado${DOMINIO}`)).rejects.toThrow("REDIRECT /");
    expect(await exigirEmpleado()).toEqual({
      empleadoId: empleado.id,
      nombre: "Empleado de prueba",
      rol: "empleado",
    });
    await expect(exigirAdmin()).rejects.toThrow(/REDIRECT \/$/);
    await expect(
      altaEmpleado(
        EMPLEADO_INICIAL,
        formulario({
          nombre: "Intruso",
          email: `intruso${DOMINIO}`,
          contrasena: CONTRASENA,
          rol: "admin",
        }),
      ),
    ).rejects.toThrow(/REDIRECT \/$/);
    expect((await usuariosDePrueba()).map((u) => u.email)).not.toContain(
      `intruso${DOMINIO}`,
    );
  });

  it("desactivado pierde la sesión abierta y no puede volver a ingresar", async () => {
    await expect(ingresar(`empleado${DOMINIO}`)).rejects.toThrow("REDIRECT /");
    await servidor.from("empleados").update({ activo: false }).eq("id", empleado.id);

    await expect(exigirEmpleado()).rejects.toThrow("REDIRECT /login");
    navegador.clear();
    expect((await ingresar(`empleado${DOMINIO}`)).error).toBe(
      "Email o contraseña incorrectos.",
    );
    await expect(exigirEmpleado()).rejects.toThrow("REDIRECT /login");
  });

  it("al salir se termina la sesión", async () => {
    await expect(ingresar(`empleado${DOMINIO}`)).rejects.toThrow("REDIRECT /");
    await expect(cerrarSesion()).rejects.toThrow("REDIRECT /login");
    await expect(exigirEmpleado()).rejects.toThrow("REDIRECT /login");
  });

  it("con la contraseña mal no ingresa", async () => {
    expect((await ingresar(`empleado${DOMINIO}`, "otra-clave-1")).error).toBe(
      "Email o contraseña incorrectos.",
    );
  });
});

describe("admin", () => {
  beforeEach(async () => {
    await expect(ingresar(`admin${DOMINIO}`)).rejects.toThrow("REDIRECT /");
  });

  it("da acceso a un empleado que después puede ingresar", async () => {
    const campos = {
      nombre: "Nueva persona",
      email: `nueva${DOMINIO}`,
      contrasena: CONTRASENA,
      rol: "empleado",
    };
    const estado = await altaEmpleado(EMPLEADO_INICIAL, formulario(campos));
    expect(estado.guardado).toBe("Nueva persona");

    const repetido = await altaEmpleado(EMPLEADO_INICIAL, formulario(campos));
    expect(repetido.errores.email).toBe("Ese email ya tiene acceso.");

    navegador.clear();
    await expect(ingresar(campos.email)).rejects.toThrow("REDIRECT /");
    expect((await exigirEmpleado()).rol).toBe("empleado");
  });

  it("muestra lo que falta y no crea nada", async () => {
    const antes = (await usuariosDePrueba()).length;
    const estado = await altaEmpleado(
      EMPLEADO_INICIAL,
      formulario({ nombre: " ", email: "sin-arroba", contrasena: "corta", rol: "jefe" }),
    );
    expect(Object.keys(estado.errores).sort()).toEqual([
      "contrasena",
      "email",
      "nombre",
      "rol",
    ]);
    expect((await usuariosDePrueba()).length).toBe(antes);
  });

  it("no puede desactivarse a sí mismo y sí a otro", async () => {
    expect(
      await cambiarAccesoDesdeFormulario(
        null,
        formulario({ empleadoId: admin.id, activo: "false" }),
      ),
    ).toBe("No podés desactivar tu propio acceso.");
    expect((await exigirAdmin()).empleadoId).toBe(admin.id);

    expect(
      await cambiarAccesoDesdeFormulario(
        null,
        formulario({ empleadoId: empleado.id, activo: "false" }),
      ),
    ).toBeNull();
    const { data } = await servidor
      .from("empleados")
      .select("activo")
      .eq("id", empleado.id)
      .single();
    expect(data!.activo).toBe(false);
  });
});

describe("base", () => {
  it("si falla el alta del empleado no queda un usuario huérfano", async () => {
    await expect(
      crearEmpleado({
        nombre: " ",
        email: `huerfano${DOMINIO}`,
        contrasena: CONTRASENA,
        rol: "empleado",
      }),
    ).rejects.toThrow();
    expect((await usuariosDePrueba()).map((u) => u.email)).not.toContain(
      `huerfano${DOMINIO}`,
    );
  });

  it("dos admins no pueden desactivarse entre sí a la vez", async () => {
    const otro = await crearEmpleado({
      nombre: "Otro admin",
      email: `otro${DOMINIO}`,
      contrasena: CONTRASENA,
      rol: "admin",
    });
    const cambiar = (actor: string, destino: string) =>
      servidor.rpc("cambiar_acceso_empleado", {
        p_actor: actor,
        p_empleado: destino,
        p_activo: false,
      });
    const resultados = await Promise.all([
      cambiar(admin.id, otro.id),
      cambiar(otro.id, admin.id),
    ]);
    expect(resultados.filter((r) => r.error === null)).toHaveLength(1);
  });

  it("la clave pública no lee empleados ni cambia accesos", async () => {
    const publica = createClient(
      process.env.SUPABASE_URL!,
      process.env.SUPABASE_PUBLISHABLE_KEY!,
      { auth: { persistSession: false } },
    );
    await publica.auth.signInWithPassword({
      email: `empleado${DOMINIO}`,
      password: CONTRASENA,
    });
    const { data, error } = await publica.from("empleados").select("*");
    expect(error ? [] : data).toEqual([]);
    const { error: errorRpc } = await publica.rpc("cambiar_acceso_empleado", {
      p_actor: admin.id,
      p_empleado: empleado.id,
      p_activo: false,
    });
    expect(errorRpc).not.toBeNull();
  });
});
