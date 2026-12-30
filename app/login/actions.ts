"use server";

import { redirect } from "next/navigation";
import type { EstadoLogin } from "../../lib/acceso";
import { clienteDeSesion, supabase } from "../../lib/supabase";

export async function iniciarSesion(
  _previo: EstadoLogin,
  formData: FormData,
): Promise<EstadoLogin> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("contrasena") ?? "");

  const auth = await clienteDeSesion();
  const { data, error } = await auth.auth.signInWithPassword({ email, password });
  // Mismo aviso para cualquier rechazo: no revela qué emails existen ni quién está desactivado.
  const rechazo = { error: "Email o contraseña incorrectos.", email };
  if (error) {
    if (error.status && error.status < 500 && error.status !== 429) return rechazo;
    return { error: "No se pudo ingresar. Probá de nuevo en unos minutos.", email };
  }

  const { data: empleado, error: errorEmpleado } = await supabase
    .from("empleados")
    .select("id")
    .eq("user_id", data.user.id)
    .eq("activo", true)
    .maybeSingle();
  if (errorEmpleado || !empleado) {
    await auth.auth.signOut({ scope: "local" });
    if (errorEmpleado) throw new Error(errorEmpleado.message);
    return rechazo;
  }
  redirect("/");
}

export async function cerrarSesion(): Promise<void> {
  const auth = await clienteDeSesion();
  await auth.auth.signOut({ scope: "local" });
  redirect("/login");
}
