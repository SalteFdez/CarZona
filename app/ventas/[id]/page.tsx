import Link from "next/link";
import { notFound } from "next/navigation";
import { ComprobanteAdmin } from "../../../components/comprobante-admin";
import { ListaItems } from "../../../components/lista-items";
import { formatearFechaYHora } from "../../../lib/fechas";
import { MEDIOS } from "../../../lib/medios";
import { exigirEmpleado } from "../../../lib/sesion";
import { obtenerVenta } from "../../../lib/ventas";

export const metadata = { title: "Venta" };

export default async function PaginaVenta({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const sesion = await exigirEmpleado();
  const { id } = await params;
  const venta = await obtenerVenta(id);
  if (!venta) notFound();

  return (
    <main>
      <h1>Venta</h1>
      <section className="tarjeta">
        <p>Fecha: {formatearFechaYHora(venta.creadaEl)}</p>
        <p>
          Medio de pago: <strong>{MEDIOS[venta.medio]}</strong>
        </p>
        {venta.vendedorNombre ? <p>Vendió: {venta.vendedorNombre}</p> : null}
        <ListaItems items={venta.items} total={venta.total} />
      </section>
      <ComprobanteAdmin sesion={sesion} operacion={{ ventaId: venta.id }} />
      <Link className="boton" href="/ventas/nueva" prefetch={false}>
        Nueva venta
      </Link>
      <Link href="/ventas">Ver todas las ventas</Link>
    </main>
  );
}
