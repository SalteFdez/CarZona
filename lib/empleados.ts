import type { Rol } from "./sesion";
import { supabase } from "./supabase";

export type Empleado = { id: string; nombre: string; rol: Rol; activo: boolean };

export class EmailRepetidoError extends Error {}

// Reglas de acceso que rechaza la base; el mensaje ya está escrito para mostrarse.
export class AccesoRechazadoError extends Error {}

export async function crearEmpleado(datos: {
  nombre: string;
  email: string;
  contrasena: string;
  rol: Rol;
}): Promise<Empleado> {
  const { data, error } = await supabase.auth.admin.createUser({
    email: datos.email,
    password: datos.contrasena,
    email_confirm: true,
  });
  if (error) {
    if (error.code === "email_exists") throw new EmailRepetidoError(error.message);
    throw new Error(error.message);
  }

  const { data: empleado, error: errorAlta } = await supabase
    .from("empleados")
    .insert({ user_id: data.user.id, nombre: datos.nombre, rol: datos.rol })
    .select("id, nombre, rol, activo")
    .single();
  if (errorAlta) {
    // Auth y la tabla no comparten transacción: si falla el alta, se borra el usuario recién creado.
    const { error: errorBorrado } = await supabase.auth.admin.deleteUser(
      data.user.id,
    );
    if (errorBorrado) {
      throw new Error(
        `${errorAlta.message} (y quedó un usuario sin empleado: ${errorBorrado.message})`,
      );
    }
    throw new Error(errorAlta.message);
  }
  return empleado as Empleado;
}

export async function listarEmpleados(): Promise<Empleado[]> {
  const { data, error } = await supabase
    .from("empleados")
    .select("id, nombre, rol, activo")
    .order("activo", { ascending: false })
    .order("nombre");
  if (error) throw new Error(error.message);
  return data as Empleado[];
}

export async function cambiarAcceso(
  actorId: string,
  empleadoId: string,
  activo: boolean,
): Promise<void> {
  const { error } = await supabase.rpc("cambiar_acceso_empleado", {
    p_actor: actorId,
    p_empleado: empleadoId,
    p_activo: activo,
  });
  if (!error) return;
  if (error.code?.startsWith("CZ")) throw new AccesoRechazadoError(error.message);
  throw new Error(error.message);
}
