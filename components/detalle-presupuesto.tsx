import { formatearFecha } from "../lib/fechas";
import type { DetallePresupuesto as Datos } from "../lib/presupuestos";
import { ListaItems } from "./lista-items";

export function DetallePresupuesto({ presupuesto }: { presupuesto: Datos }) {
  return (
    <section className="tarjeta">
      <p>
        Cliente: <strong>{presupuesto.clienteNombre}</strong>
      </p>
      <p>
        Vehículo:{" "}
        <strong>
          {presupuesto.marca} {presupuesto.modelo} · {presupuesto.patente}
        </strong>
      </p>
      <p>Fecha: {formatearFecha(presupuesto.creadoEl)}</p>
      <ListaItems items={presupuesto.items} total={presupuesto.total} />
    </section>
  );
}
