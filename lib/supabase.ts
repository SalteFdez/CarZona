import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

// Cliente del servidor con la clave secreta: saltea RLS, así que se usa siempre después de un guard.
export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

// La sesión vive en cookies que el navegador no puede leer: la app no usa Supabase del lado del cliente.
export const OPCIONES_COOKIE = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;

// Cliente con la sesión de quien hace el pedido: solo para autenticar.
export async function clienteDeSesion() {
  const almacen = await cookies();
  return createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: OPCIONES_COOKIE,
      cookies: {
        getAll: () => almacen.getAll(),
        setAll: (nuevas) => {
          try {
            for (const { name, value, options } of nuevas) {
              almacen.set(name, value, options);
            }
          } catch {
            // Un Server Component no puede escribir cookies; la renovación la guarda proxy.ts.
          }
        },
      },
    },
  );
}
