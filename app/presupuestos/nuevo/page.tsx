import Link from "next/link";
import { BuscadorVehiculo } from "../../../components/buscador-vehiculo";
import { FormularioPresupuesto } from "../../../components/formulario-presupuesto";
import {
  buscarVehiculos,
  obtenerVehiculoDeCliente,
} from "../../../lib/busqueda";
import { exigirEmpleado } from "../../../lib/sesion";
import { guardarPresupuesto } from "../actions";

export const metadata = { title: "Nuevo presupuesto" };

export default async function PaginaNuevoPresupuesto({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirEmpleado();
  const { q, cliente, vehiculo } = await searchParams;
  const elegido = await obtenerVehiculoDeCliente(cliente, vehiculo);

  if (elegido) {
    return (
      <main>
        <h1>Nuevo presupuesto</h1>
        <section className="tarjeta">
          <p>
            <strong>{elegido.patente}</strong> · {elegido.marca} {elegido.modelo}
          </p>
          <p>{elegido.clienteNombre}</p>
          <Link href="/presupuestos/nuevo">Cambiar vehículo</Link>
        </section>
        <FormularioPresupuesto
          accion={guardarPresupuesto}
          clienteId={elegido.clienteId}
          vehiculoId={elegido.vehiculoId}
        />
      </main>
    );
  }

  const texto = typeof q === "string" ? q : "";
  return (
    <main>
      <h1>Nuevo presupuesto</h1>
      <BuscadorVehiculo
        ruta="/presupuestos/nuevo"
        texto={texto}
        resultados={await buscarVehiculos(texto)}
      />
    </main>
  );
}
