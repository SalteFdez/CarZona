// Crea el primer admin. Los siguientes accesos se dan desde /empleados.
// Uso: ADMIN_NOMBRE=... ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run crear-admin
import { createClient } from "@supabase/supabase-js";

const { ADMIN_NOMBRE, ADMIN_EMAIL, ADMIN_PASSWORD, SUPABASE_URL, SUPABASE_SECRET_KEY } =
  process.env;

function salir(mensaje) {
  console.error(mensaje);
  process.exit(1);
}

if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) salir("Faltan las variables de Supabase en .env.local.");
if (!ADMIN_NOMBRE?.trim() || !ADMIN_EMAIL?.trim() || !ADMIN_PASSWORD) {
  salir("Definí ADMIN_NOMBRE, ADMIN_EMAIL y ADMIN_PASSWORD.");
}
if (ADMIN_PASSWORD.length < 8) salir("La contraseña necesita al menos 8 caracteres.");

const supabase = createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

const { count, error: errorConsulta } = await supabase
  .from("empleados")
  .select("id", { count: "exact", head: true })
  .eq("rol", "admin")
  .eq("activo", true);
if (errorConsulta) salir(errorConsulta.message);
if (count > 0) salir("Ya hay un admin activo: usá la pantalla Empleados.");

const { data, error } = await supabase.auth.admin.createUser({
  email: ADMIN_EMAIL.trim().toLowerCase(),
  password: ADMIN_PASSWORD,
  email_confirm: true,
});
if (error) salir(error.message);

const { error: errorAlta } = await supabase
  .from("empleados")
  .insert({ user_id: data.user.id, nombre: ADMIN_NOMBRE.trim(), rol: "admin" });
if (errorAlta) {
  await supabase.auth.admin.deleteUser(data.user.id);
  salir(errorAlta.message);
}
console.log("Admin creado. Ya puede ingresar en /login.");
