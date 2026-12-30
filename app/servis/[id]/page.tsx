import Link from "next/link";
import { notFound } from "next/navigation";
import { FichaServis } from "../../../components/ficha-servis";
import { TrabajosServis } from "../../../components/trabajos-servis";
import { obtenerServis } from "../../../lib/servis";
import { exigirEmpleado } from "../../../lib/sesion";
import { agregarItemDesdeFormulario, cambiarServis } from "../actions";

export const metadata = { title: "Servis" };

export default async function PaginaServis({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await exigirEmpleado();
  const servis = await obtenerServis((await params).id);
  if (!servis) notFound();

  return (
    <main>
      <h1>Servis</h1>
      <FichaServis servis={servis} />
      <TrabajosServis
        servis={servis}
        cambiar={cambiarServis}
        agregar={agregarItemDesdeFormulario}
      />
      <Link href="/servis">Ver servis en curso</Link>
    </main>
  );
}
