import Link from "next/link";
import type { VehiculoEncontrado } from "../lib/busqueda";

// Busca por GET sobre la misma ruta (?q=) y deja elegir un par cliente-vehículo (?cliente=&vehiculo=).
export function BuscadorVehiculo({
  ruta,
  texto,
  resultados,
}: {
  ruta: string;
  texto: string;
  resultados: VehiculoEncontrado[];
}) {
  return (
    <>
      <form action={ruta} role="search" className="buscador">
        <div className="campo">
          <label htmlFor="q">Patente o nombre del cliente</label>
          <input id="q" name="q" type="search" autoComplete="off" defaultValue={texto} />
        </div>
        <button type="submit">Buscar</button>
      </form>

      {resultados.length > 0 ? (
        <ul className="lista" aria-label="Vehículos encontrados">
          {resultados.map((r) => (
            <li key={`${r.clienteId}-${r.vehiculoId}`}>
              <Link
                href={`${ruta}?cliente=${r.clienteId}&vehiculo=${r.vehiculoId}`}
                prefetch={false}
              >
                <strong>{r.patente}</strong> · {r.marca} {r.modelo}
                <br />
                {r.clienteNombre}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {texto.trim() !== "" && resultados.length === 0 ? (
        <p role="status">No encontramos vehículos con esa patente o ese nombre.</p>
      ) : null}
    </>
  );
}
