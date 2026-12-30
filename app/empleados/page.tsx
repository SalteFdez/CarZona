import { FormularioEmpleado } from "../../components/formulario-empleado";
import { ListaEmpleados } from "../../components/lista-empleados";
import { listarEmpleados } from "../../lib/empleados";
import { exigirAdmin } from "../../lib/sesion";
import { altaEmpleado, cambiarAccesoDesdeFormulario } from "./actions";

export default async function PaginaEmpleados() {
  const sesion = await exigirAdmin();
  const empleados = await listarEmpleados();
  return (
    <main>
      <h1>Empleados</h1>
      <ListaEmpleados
        empleados={empleados}
        propioId={sesion.empleadoId}
        accion={cambiarAccesoDesdeFormulario}
      />
      <FormularioEmpleado accion={altaEmpleado} />
    </main>
  );
}
