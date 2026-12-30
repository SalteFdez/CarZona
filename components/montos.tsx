import { formatearPesos } from "../lib/dinero";

// Una tarjeta con renglones "nombre … importe" y su total al pie.
export function Montos({
  titulo,
  filas,
  total,
}: {
  titulo: string;
  filas: [nombre: string, monto: number][];
  total?: [nombre: string, monto: number];
}) {
  return (
    <section className="tarjeta" aria-label={titulo}>
      <h2>{titulo}</h2>
      <ul className="detalle-items">
        {filas.map(([nombre, monto]) => (
          <li key={nombre}>
            <span>{nombre}</span>
            <span>{formatearPesos(monto)}</span>
          </li>
        ))}
      </ul>
      {total ? (
        <p className="total">
          {total[0]}: {formatearPesos(total[1])}
        </p>
      ) : null}
    </section>
  );
}
