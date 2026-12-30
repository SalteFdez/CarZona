import { randomUUID } from "node:crypto";
import { FormularioVenta } from "../../../components/formulario-venta";
import { exigirEmpleado } from "../../../lib/sesion";
import { guardarVenta } from "../actions";

export const metadata = { title: "Nueva venta" };

export default async function PaginaNuevaVenta() {
  await exigirEmpleado();
  return (
    <main>
      <h1>Nueva venta</h1>
      <FormularioVenta accion={guardarVenta} claveEnvio={randomUUID()} />
    </main>
  );
}
