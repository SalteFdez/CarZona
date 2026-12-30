import Link from "next/link";
import { formatearPesos } from "../lib/dinero";
import type { Expediente as Datos } from "../lib/expediente";
import { formatearFecha } from "../lib/fechas";
import { NOMBRE_ESTADO } from "./ficha-servis";

export function Expediente({ expediente }: { expediente: Datos }) {
  return (
    <>
      <h1>{expediente.nombre}</h1>
      <p>Teléfono: {expediente.telefono}</p>
      {expediente.vehiculos.map((vehiculo) => (
        <section key={vehiculo.id} className="tarjeta" aria-label={vehiculo.patente}>
          <h2>
            {vehiculo.patente} · {vehiculo.marca} {vehiculo.modelo}
          </h2>
          {vehiculo.servis.length === 0 ? <p>Todavía no tuvo servis.</p> : null}
          {vehiculo.servis.map((servis) => (
            <article key={servis.id}>
              <h3>
                <Link href={`/servis/${servis.id}`} prefetch={false}>
                  {formatearFecha(servis.ingresadoEl)}
                </Link>{" "}
                · {NOMBRE_ESTADO[servis.estado]}
              </h3>
              <p>
                {servis.mecanicoNombre} · {formatearPesos(servis.total)}
              </p>
              {servis.trabajos.length === 0 ? (
                <p>Sin trabajos cargados.</p>
              ) : (
                <ul>
                  {servis.trabajos.map((trabajo) => (
                    <li key={trabajo.id}>
                      {trabajo.descripcion}
                      {trabajo.hecho ? "" : " (pendiente)"}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </section>
      ))}
    </>
  );
}
