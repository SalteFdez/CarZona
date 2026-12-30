import Link from "next/link";
import { formatearNumero, listarComprobantes } from "../../lib/comprobantes";
import { formatearFechaYHora } from "../../lib/fechas";
import { exigirAdmin } from "../../lib/sesion";

export const metadata = { title: "Comprobantes" };

export default async function PaginaComprobantes() {
  await exigirAdmin();
  const comprobantes = await listarComprobantes();
  return (
    <main>
      <h1>Comprobantes</h1>
      {comprobantes.length === 0 ? (
        <p>Se generan desde un servis entregado o una venta.</p>
      ) : (
        <ul className="lista">
          {comprobantes.map((c) => (
            <li key={c.id}>
              <Link
                href={c.servisId ? `/servis/${c.servisId}` : `/ventas/${c.ventaId}`}
                prefetch={false}
              >
                <strong>
                  {c.numero ? formatearNumero(c.numero) : "Requiere factura de ARCA"}
                </strong>
                <br />
                {c.servisId ? "Servis" : "Venta"} · {formatearFechaYHora(c.creadoEl)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
