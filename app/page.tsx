import { FormularioRegistro } from "../components/formulario-registro";
import { registrarDesdeFormulario } from "./actions";

export default function PaginaRegistro() {
  return <FormularioRegistro accion={registrarDesdeFormulario} />;
}
