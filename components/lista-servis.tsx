import Link from "next/link";
import { formatearFechaYHora } from "../lib/fechas";
import type { ResumenServis } from "../lib/servis";

function avance(servis: ResumenServis): string {
  if (servis.items === 0) return "Sin trabajos cargados";
  if (servis.pendientes === 0) return "Todo hecho, falta terminarlo";
  return `Faltan ${servis.pendientes} de ${servis.items} trabajos`;
}

export function ListaServis({
  servis,
  ahora,
}: {
  servis: ResumenServis[];
  ahora: Date;
}) {
  const grupos = [
    { titulo: "En curso", filas: servis.filter((s) => s.estado === "en_curso") },
    {
      titulo: "Listos para retirar",
      filas: servis.filter((s) => s.estado === "terminado"),
    },
  ];
  return grupos.map(({ titulo, filas }) => (
    <section key={titulo}>
      <h2>
        {titulo} ({filas.length})
      </h2>
      <ul className="lista" aria-label={titulo}>
        {filas.map((s) => (
          <li key={s.id}>
            <Link href={`/servis/${s.id}`} prefetch={false}>
              <strong>{s.patente}</strong> · {s.marca} {s.modelo}
              <br />
              {s.clienteNombre} · {s.mecanicoNombre}
              {s.estado === "en_curso" ? (
                <>
                  <br />
                  {avance(s)}
                  <br />
                  Listo: {formatearFechaYHora(s.listoEstimado)}
                  {new Date(s.listoEstimado) < ahora ? (
                    <strong className="error"> Atrasado</strong>
                  ) : null}
                </>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  ));
}
