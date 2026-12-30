import { formatearPesos } from "../lib/dinero";
import { formatearFecha } from "../lib/fechas";
import type { DetallePresupuesto as Datos } from "../lib/presupuestos";

const cantidad = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });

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

      <ul className="detalle-items" aria-label="Ítems">
        {presupuesto.items.map((item) => (
          <li key={item.id}>
            <span>
              {item.descripcion}
              <small>
                {cantidad.format(item.cantidad)} ×{" "}
                {formatearPesos(item.precioUnitario)}
              </small>
            </span>
            <span>{formatearPesos(item.subtotal)}</span>
          </li>
        ))}
      </ul>

      <p className="total">
        Total: <strong>{formatearPesos(presupuesto.total)}</strong>
      </p>
    </section>
  );
}
