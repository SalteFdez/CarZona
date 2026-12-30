import Link from "next/link";
import { ListaServis } from "../../components/lista-servis";
import { listarServisEnTaller } from "../../lib/servis-trabajo";
import { exigirEmpleado } from "../../lib/sesion";

export const metadata = { title: "Servis en curso" };

export default async function PaginaServisEnCurso() {
  await exigirEmpleado();
  const servis = await listarServisEnTaller();
  return (
    <main>
      <h1>Servis en curso</h1>
      <Link className="boton" href="/servis/nuevo">
        Ingresar un vehículo
      </Link>
      <ListaServis servis={servis} ahora={new Date()} />
    </main>
  );
}
