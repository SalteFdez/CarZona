import Link from "next/link";
import { Montos } from "../../components/montos";
import { SelectorPeriodo } from "../../components/selector-periodo";
import { avisosDeCaja, cierreTaller } from "../../lib/cierres";
import { formatearPesos } from "../../lib/dinero";
import { periodoOActual } from "../../lib/periodos";
import { exigirAdmin } from "../../lib/sesion";

export const metadata = { title: "Cierres" };

export default async function PaginaCierres({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirAdmin();
  const { tipo, dia } = await searchParams;
  const periodo = periodoOActual(tipo, dia);
  const cierre = await cierreTaller(periodo);
  const { totales } = cierre;
  const avisos = avisosDeCaja(cierre);
  const parametros = `tipo=${periodo.tipo}&dia=${periodo.dia}`;

  return (
    <main>
      <h1>Cierres del taller</h1>
      <SelectorPeriodo ruta="/cierres" periodo={periodo} />
      <Montos
        titulo="Entró"
        filas={[
          ["Servis", totales.servis],
          ["Ventas", totales.ventas],
        ]}
        total={["Total", totales.entradas]}
      />
      <Montos
        titulo="Se gastó"
        filas={[
          ["Gastos del taller", totales.gastos],
          ["Pagos a empleados", totales.pagos],
        ]}
        total={["Total", totales.salidas]}
      />
      <section className="tarjeta" aria-label="Resultado">
        <p className="total">Quedó: {formatearPesos(totales.resultado)}</p>
      </section>
      {avisos.length > 0 ? (
        <section className="tarjeta" aria-label="Avisos">
          {avisos.map((aviso) => (
            <p key={aviso}>{aviso}</p>
          ))}
          <Link href="/caja">Revisar la caja</Link>
        </section>
      ) : null}
      <a className="boton" href={`/cierres/pdf?${parametros}`} target="_blank">
        Descargar PDF
      </a>
      <Link href={`/cierres/empleados?${parametros}`}>Ver por empleado</Link>
    </main>
  );
}
