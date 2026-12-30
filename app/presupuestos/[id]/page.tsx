import Link from "next/link";
import { notFound } from "next/navigation";
import { DetallePresupuesto } from "../../../components/detalle-presupuesto";
import { obtenerPresupuesto } from "../../../lib/presupuestos";
import { exigirEmpleado } from "../../../lib/sesion";

export const metadata = { title: "Presupuesto" };

export default async function PaginaPresupuesto({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigirEmpleado();
  const { id } = await params;
  const presupuesto = await obtenerPresupuesto(id);
  if (!presupuesto) notFound();

  return (
    <main>
      <h1>Presupuesto</h1>
      <DetallePresupuesto presupuesto={presupuesto} />
      <Link
        className="boton"
        href={`/servis/nuevo?cliente=${presupuesto.clienteId}&vehiculo=${presupuesto.vehiculoId}&presupuesto=${presupuesto.id}`}
        prefetch={false}
      >
        Ingresar a servis
      </Link>
      <Link href="/presupuestos">Ver todos los presupuestos</Link>
    </main>
  );
}
