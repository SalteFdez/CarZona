import Link from "next/link";
import { formatearFechaYHora } from "../lib/fechas";
import type { EstadoServis, ResumenServis } from "../lib/servis";

export const NOMBRE_ESTADO: Record<EstadoServis, string> = {
  en_curso: "En curso",
  terminado: "Listo para retirar",
  entregado: "Entregado",
};

export function FichaServis({ servis }: { servis: ResumenServis }) {
  return (
    <section className="tarjeta">
      <p>
        <strong>{servis.patente}</strong> · {servis.marca} {servis.modelo}
      </p>
      <p>
        <Link href={`/clientes/${servis.clienteId}`} prefetch={false}>
          {servis.clienteNombre}
        </Link>{" "}
        · {servis.clienteTelefono}
      </p>
      <p>
        Estado: <strong>{NOMBRE_ESTADO[servis.estado]}</strong>
      </p>
      <p>Mecánico: {servis.mecanicoNombre}</p>
      <p>Ingresó: {formatearFechaYHora(servis.ingresadoEl)}</p>
      <p>
        Listo estimado:{" "}
        <strong>{formatearFechaYHora(servis.listoEstimado)}</strong>
      </p>
    </section>
  );
}
