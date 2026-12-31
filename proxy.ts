import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Renueva la sesión y manda a /login a quien no la tiene. Es solo la primera barrera:
// el permiso real lo controlan exigirEmpleado y exigirAdmin en cada página y acción.
export async function proxy(request: NextRequest) {
  let respuesta = NextResponse.next({ request });
  const auth = createServerClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_PUBLISHABLE_KEY!,
    {
      cookieOptions: {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (nuevas, cabeceras) => {
          for (const { name, value } of nuevas) request.cookies.set(name, value);
          respuesta = NextResponse.next({ request });
          for (const { name, value, options } of nuevas) {
            respuesta.cookies.set(name, value, options);
          }
          for (const [nombre, valor] of Object.entries(cabeceras ?? {})) {
            respuesta.headers.set(nombre, valor);
          }
        },
      },
    },
  );

  const { data } = await auth.auth.getClaims();
  if (!data && request.nextUrl.pathname !== "/login") {
    const destino = NextResponse.redirect(new URL("/login", request.url), 303);
    for (const cookie of respuesta.cookies.getAll()) destino.cookies.set(cookie);
    return destino;
  }
  return respuesta;
}

export const config = {
  // Afuera quedan solo archivos públicos: el navegador los pide sin sesión para instalar la app.
  matcher: [
    "/((?!_next/static|_next/image|iconos/|(?:favicon\\.ico|icon\\.png|apple-icon\\.png|manifest\\.webmanifest|sw\\.js|sin-conexion\\.html)$).*)",
  ],
};
