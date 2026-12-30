import { redirect } from "next/navigation";
import { FormularioLogin } from "../../components/formulario-login";
import { obtenerSesion } from "../../lib/sesion";
import { iniciarSesion } from "./actions";

export default async function PaginaLogin() {
  if (await obtenerSesion()) redirect("/");
  return <FormularioLogin accion={iniciarSesion} />;
}
