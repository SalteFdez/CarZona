import Link from "next/link";
import { BuscadorVehiculo } from "../../../components/buscador-vehiculo";
import { FormularioIngreso } from "../../../components/formulario-ingreso";
import { buscarVehiculos, obtenerVehiculoDeCliente } from "../../../lib/busqueda";
import { listarEmpleados } from "../../../lib/empleados";
import { presupuestosDisponibles } from "../../../lib/servis";
import { exigirEmpleado } from "../../../lib/sesion";
import { ingresarDesdeFormulario } from "../actions";

export const metadata = { title: "Ingresar a servis" };

export default async function PaginaIngreso({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirEmpleado();
  const { q, cliente, vehiculo, presupuesto } = await searchParams;
  const elegido = await obtenerVehiculoDeCliente(cliente, vehiculo);

  if (!elegido) {
    const texto = typeof q === "string" ? q : "";
    return (
      <main>
        <h1>Ingresar a servis</h1>
        <BuscadorVehiculo
          ruta="/servis/nuevo"
          texto={texto}
          resultados={await buscarVehiculos(texto)}
        />
      </main>
    );
  }

  const [presupuestos, empleados] = await Promise.all([
    presupuestosDisponibles(elegido.clienteId, elegido.vehiculoId),
    listarEmpleados(),
  ]);
  return (
    <main>
      <h1>Ingresar a servis</h1>
      <section className="tarjeta">
        <p>
          <strong>{elegido.patente}</strong> · {elegido.marca} {elegido.modelo}
        </p>
        <p>{elegido.clienteNombre}</p>
        <Link href="/servis/nuevo">Cambiar vehículo</Link>
      </section>
      <FormularioIngreso
        accion={ingresarDesdeFormulario}
        clienteId={elegido.clienteId}
        vehiculoId={elegido.vehiculoId}
        presupuestos={presupuestos}
        presupuestoElegido={
          presupuestos.find((p) => p.id === presupuesto)?.id ?? ""
        }
        mecanicos={empleados
          .filter((e) => e.activo)
          .map(({ id, nombre }) => ({ id, nombre }))}
      />
    </main>
  );
}
