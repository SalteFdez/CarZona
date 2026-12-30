import Link from "next/link";
import { SelectorPeriodo } from "../../../components/selector-periodo";
import { cierreEmpleados } from "../../../lib/cierres-empleados";
import { formatearPesos } from "../../../lib/dinero";
import { periodoOActual } from "../../../lib/periodos";
import { exigirAdmin } from "../../../lib/sesion";

export const metadata = { title: "Cierres por empleado" };

export default async function PaginaCierresEmpleados({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirAdmin();
  const { tipo, dia } = await searchParams;
  const periodo = periodoOActual(tipo, dia);
  const empleados = await cierreEmpleados(periodo);
  const parametros = `tipo=${periodo.tipo}&dia=${periodo.dia}`;

  return (
    <main>
      <h1>Cierres por empleado</h1>
      <SelectorPeriodo ruta="/cierres/empleados" periodo={periodo} />
      {empleados.length === 0 ? <p>No hay empleados para mostrar.</p> : null}
      {empleados.map((empleado) => (
        <section key={empleado.id} className="tarjeta" aria-label={empleado.nombre}>
          <h2>{empleado.nombre}</h2>
          <ul className="detalle-items">
            <li>
              <span>
                Facturado
                <small>
                  {empleado.servis === 1 ? "1 servis cobrado" : `${empleado.servis} servis cobrados`}
                </small>
              </span>
              <span>{formatearPesos(empleado.facturado)}</span>
            </li>
            <li>
              <span>Se le pagó</span>
              <span>{formatearPesos(empleado.pagado)}</span>
            </li>
          </ul>
          <p className="total">Diferencia: {formatearPesos(empleado.diferencia)}</p>
        </section>
      ))}
      <a className="boton" href={`/cierres/empleados/pdf?${parametros}`} target="_blank">
        Descargar PDF
      </a>
      <Link href={`/cierres?${parametros}`}>Ver el cierre del taller</Link>
    </main>
  );
}
