import { redirect } from "next/navigation";
import { cache } from "react";
import { clienteDeSesion, supabase } from "./supabase";

export type Rol = "admin" | "empleado";

export type Sesion = {
  empleadoId: string;
  nombre: string;
  rol: Rol;
};

// getUser valida el token contra Auth, y rol y activo se leen de la base en cada pedido:
// un empleado desactivado pierde el acceso en el momento.
export const obtenerSesion = cache(async (): Promise<Sesion | null> => {
  const auth = await clienteDeSesion();
  const { data } = await auth.auth.getUser();
  if (!data.user) return null;

  const { data: empleado, error } = await supabase
    .from("empleados")
    .select("id, nombre, rol")
    .eq("user_id", data.user.id)
    .eq("activo", true)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!empleado) return null;
  return { empleadoId: empleado.id, nombre: empleado.nombre, rol: empleado.rol };
});

// Cualquier rol activo. Va al principio de cada página y de cada server action.
export async function exigirEmpleado(): Promise<Sesion> {
  const sesion = await obtenerSesion();
  if (!sesion) redirect("/login");
  return sesion;
}

export async function exigirAdmin(): Promise<Sesion> {
  const sesion = await exigirEmpleado();
  if (sesion.rol !== "admin") redirect("/");
  return sesion;
}
