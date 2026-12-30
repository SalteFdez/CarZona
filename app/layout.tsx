import type { ReactNode } from "react";
import { Navegacion } from "../components/navegacion";
import { obtenerSesion } from "../lib/sesion";
import { cerrarSesion } from "./login/actions";
import "./globals.css";

export const metadata = {
  title: "CarZona: gestión del taller",
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const sesion = await obtenerSesion();
  return (
    <html lang="es">
      <body>
        {sesion ? <Navegacion sesion={sesion} salir={cerrarSesion} /> : null}
        {children}
      </body>
    </html>
  );
}
