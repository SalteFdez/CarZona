import { randomUUID } from "node:crypto";
import { FormularioEgreso } from "../../components/formulario-egreso";
import { ListaEgresos } from "../../components/lista-egresos";
import { esMes, hoyEnArgentina } from "../../lib/dias";
import { formatearPesos } from "../../lib/dinero";
import { listarEmpleados } from "../../lib/empleados";
import { egresosDelMes } from "../../lib/gastos";
import { exigirAdmin } from "../../lib/sesion";
import { anular, guardarGasto, guardarPago } from "./actions";

export const metadata = { title: "Gastos" };

export default async function PaginaGastos({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirAdmin();
  const hoy = hoyEnArgentina();
  const { mes: pedido } = await searchParams;
  const mes = esMes(pedido) ? pedido : hoy.slice(0, 7);
  const [resumen, empleados] = await Promise.all([
    egresosDelMes(mes),
    listarEmpleados(),
  ]);

  return (
    <main>
      <h1>Gastos</h1>
      <details className="desplegable">
        <summary>Cargar un gasto del taller</summary>
        <FormularioEgreso accion={guardarGasto} claveEnvio={randomUUID()} hoy={hoy} />
      </details>
      <details className="desplegable">
        <summary>Cargar un pago a un empleado</summary>
        <FormularioEgreso
          accion={guardarPago}
          claveEnvio={randomUUID()}
          hoy={hoy}
          empleados={empleados.map((e) => ({
            valor: e.id,
            texto: e.activo ? e.nombre : `${e.nombre} (sin acceso)`,
          }))}
        />
      </details>

      <form action="/gastos" className="buscador">
        <div className="campo">
          <label htmlFor="mes">Mes</label>
          <input key={mes} id="mes" name="mes" type="month" defaultValue={mes} />
        </div>
        <button type="submit" className="secundario">
          Ver mes
        </button>
      </form>

      <section className="tarjeta" aria-label="Totales del mes">
        <p>Gastos del taller: {formatearPesos(resumen.gastos)}</p>
        <p>Pagos a empleados: {formatearPesos(resumen.pagos)}</p>
        <p className="total">Total: {formatearPesos(resumen.total)}</p>
      </section>

      {resumen.egresos.length === 0 ? (
        <p>No hay gastos ni pagos en este mes.</p>
      ) : (
        <ListaEgresos egresos={resumen.egresos} accion={anular} />
      )}
    </main>
  );
}
