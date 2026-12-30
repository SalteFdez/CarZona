import { formatearPesos } from "../lib/dinero";

const cantidad = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });

export function ListaItems({
  items,
  total,
}: {
  items: {
    id: string;
    descripcion: string;
    cantidad: number;
    precioUnitario: number;
    subtotal: number;
  }[];
  total: number;
}) {
  return (
    <>
      <ul className="detalle-items" aria-label="Ítems">
        {items.map((item) => (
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
        Total: <strong>{formatearPesos(total)}</strong>
      </p>
    </>
  );
}
