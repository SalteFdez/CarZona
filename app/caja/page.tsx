import Link from "next/link";
import { FormularioCierre } from "../../components/formulario-cierre";
import { Montos } from "../../components/montos";
import { diasPendientes, obtenerCaja, type PorMedio } from "../../lib/caja";
import { esDiaRegistrable, formatearDia, hoyEnArgentina } from "../../lib/dias";
import { formatearPesos } from "../../lib/dinero";
import { formatearFechaYHora } from "../../lib/fechas";
import { MEDIOS, type Medio } from "../../lib/medios";
import { exigirAdmin } from "../../lib/sesion";
import { cerrarDesdeFormulario } from "./actions";

export const metadata = { title: "Caja" };

const MAXIMO_PENDIENTES = 15;

function filas(montos: PorMedio): [string, number][] {
  return Object.entries(MEDIOS).map(([medio, nombre]) => [nombre, montos[medio as Medio]]);
}

// Como lo lee el formulario: "15000,50".
function paraCampo(monto: number | undefined | null): string {
  return monto == null ? "" : monto.toFixed(2).replace(".", ",");
}

export default async function PaginaCaja({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirAdmin();
  const hoy = hoyEnArgentina();
  const { dia: pedido } = await searchParams;
  const dia = esDiaRegistrable(pedido, hoy) ? pedido : hoy;
  const [caja, pendientes] = await Promise.all([obtenerCaja(dia), diasPendientes()]);
  const { totales, cierre } = caja;

  return (
    <main>
      <h1>Caja del {formatearDia(dia)}</h1>
      <form action="/caja" className="buscador">
        <div className="campo">
          <label htmlFor="dia">Día</label>
          <input key={dia} id="dia" name="dia" type="date" max={hoy} defaultValue={dia} />
        </div>
        <button type="submit" className="secundario">
          Ver día
        </button>
      </form>

      {caja.cambio ? (
        <p role="alert" className="tarjeta error">
          Los movimientos de este día cambiaron después del cierre. Revisalos y volvé a cerrar.
        </p>
      ) : null}
      {cierre ? (
        <section className="confirmacion">
          <h2>Caja cerrada</h2>
          <p>Efectivo al empezar: {formatearPesos(cierre.saldoInicial)}</p>
          <p>Efectivo esperado: {formatearPesos(cierre.esperado)}</p>
          <p>Efectivo contado: {formatearPesos(cierre.contado)}</p>
          <p>
            <strong>Diferencia: {formatearPesos(cierre.diferencia)}</strong>
          </p>
          <p>
            {formatearFechaYHora(cierre.cerradoEl)}
            {cierre.cerradoPor ? ` · ${cierre.cerradoPor}` : ""}
          </p>
          <a href={`/caja/pdf?dia=${dia}`} target="_blank">
            Descargar PDF
          </a>
        </section>
      ) : null}

      <Montos
        titulo="Entró"
        filas={filas(totales.entradasPorMedio)}
        total={["Total", totales.entradas]}
      />
      <Montos
        titulo="Salió"
        filas={filas(totales.salidasPorMedio)}
        total={["Total", totales.salidas]}
      />

      <FormularioCierre
        key={dia}
        dia={dia}
        saldo={paraCampo(cierre ? cierre.saldoInicial : caja.saldoSugerido)}
        contado={paraCampo(cierre?.contado)}
        efectivoDelDia={
          totales.entradasPorMedio.efectivo - totales.salidasPorMedio.efectivo
        }
        yaCerrado={cierre !== null}
        accion={cerrarDesdeFormulario}
      />

      {pendientes.length > 0 ? (
        <section>
          <h2>Días para revisar ({pendientes.length})</h2>
          <ul className="lista">
            {pendientes.slice(0, MAXIMO_PENDIENTES).map((pendiente) => (
              <li key={pendiente.dia}>
                <Link href={`/caja?dia=${pendiente.dia}`} prefetch={false}>
                  <strong>{formatearDia(pendiente.dia)}</strong>
                  <p>
                    {pendiente.motivo === "cambio"
                      ? "Cambió después del cierre"
                      : "Tiene movimientos y no se cerró"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
          {pendientes.length > MAXIMO_PENDIENTES ? (
            <p>Se muestran los {MAXIMO_PENDIENTES} más recientes.</p>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
