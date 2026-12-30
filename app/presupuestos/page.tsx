import Link from "next/link";
import { formatearPesos } from "../../lib/dinero";
import { formatearFecha } from "../../lib/fechas";
import { listarPresupuestos } from "../../lib/presupuestos";
import { exigirEmpleado } from "../../lib/sesion";

export const metadata = { title: "Presupuestos" };

export default async function PaginaPresupuestos() {
  await exigirEmpleado();
  const presupuestos = await listarPresupuestos();

  return (
    <main>
      <h1>Presupuestos</h1>
      <Link className="boton" href="/presupuestos/nuevo">
        Nuevo presupuesto
      </Link>
      {presupuestos.length === 0 ? (
        <p>Todavía no hay presupuestos.</p>
      ) : (
        <ul className="lista">
          {presupuestos.map((p) => (
            <li key={p.id}>
              <Link href={`/presupuestos/${p.id}`} prefetch={false}>
                <strong>{p.patente}</strong> · {p.clienteNombre}
                <br />
                {formatearFecha(p.creadoEl)} · {formatearPesos(p.total)}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
