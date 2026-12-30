import Link from "next/link";
import { formatearPesos } from "../../lib/dinero";
import { formatearFechaYHora } from "../../lib/fechas";
import { MEDIOS } from "../../lib/medios";
import { exigirEmpleado } from "../../lib/sesion";
import { listarVentas } from "../../lib/ventas";

export const metadata = { title: "Ventas" };

export default async function PaginaVentas() {
  await exigirEmpleado();
  const ventas = await listarVentas();

  return (
    <main>
      <h1>Ventas</h1>
      <Link className="boton" href="/ventas/nueva" prefetch={false}>
        Nueva venta
      </Link>
      {ventas.length === 0 ? (
        <p>Todavía no hay ventas.</p>
      ) : (
        <ul className="lista">
          {ventas.map((venta) => (
            <li key={venta.id}>
              <Link href={`/ventas/${venta.id}`} prefetch={false}>
                <strong>{formatearPesos(venta.total)}</strong> · {MEDIOS[venta.medio]}
                <br />
                {venta.productos}
                <br />
                {formatearFechaYHora(venta.creadaEl)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
