import Link from "next/link";
import { notFound } from "next/navigation";
import { Expediente } from "../../../components/expediente";
import { obtenerExpediente } from "../../../lib/expediente";
import { exigirEmpleado } from "../../../lib/sesion";

export const metadata = { title: "Expediente" };

export default async function PaginaExpediente({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigirEmpleado();
  const expediente = await obtenerExpediente((await params).id);
  if (!expediente) notFound();
  return (
    <main>
      <Expediente expediente={expediente} />
      <Link href="/clientes">Buscar otro cliente</Link>
    </main>
  );
}
