import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Navegacion } from "../components/navegacion";
import { RegistrarSw } from "../components/registrar-sw";
import { obtenerSesion } from "../lib/sesion";
import { cerrarSesion } from "./login/actions";
import "./globals.css";

export const metadata: Metadata = {
  title: "CarZona: gestión del taller",
  applicationName: "CarZona",
  appleWebApp: { capable: true, title: "CarZona", statusBarStyle: "default" },
  // Los montos y las patentes no son teléfonos.
  formatDetection: { telephone: false },
};

export const viewport: Viewport = { themeColor: "#1d4ed8" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const sesion = await obtenerSesion();
  return (
    <html lang="es">
      <body>
        {sesion ? <Navegacion sesion={sesion} salir={cerrarSesion} /> : null}
        {children}
        <RegistrarSw />
      </body>
    </html>
  );
}
