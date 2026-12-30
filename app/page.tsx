import { FormularioRegistro } from "../components/formulario-registro";
import { exigirEmpleado } from "../lib/sesion";
import { registrarDesdeFormulario } from "./actions";

export default async function PaginaRegistro() {
  await exigirEmpleado();
  return <FormularioRegistro accion={registrarDesdeFormulario} />;
}
