import { notFound } from "next/navigation";
import { FichaServis } from "../../../components/ficha-servis";
import { formatearPesos } from "../../../lib/dinero";
import { obtenerServis } from "../../../lib/servis";
import { exigirEmpleado } from "../../../lib/sesion";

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
      {servis.detalle.length > 0 ? (
        <section className="tarjeta">
          <ul className="detalle-items" aria-label="Trabajos">
            {servis.detalle.map((item) => (
              <li key={item.id}>
                <span>{item.descripcion}</span>
                <span>{formatearPesos(item.subtotal)}</span>
              </li>
            ))}
          </ul>
          <p className="total">
            Total: <strong>{formatearPesos(servis.total)}</strong>
          </p>
        </section>
      ) : null}
    </main>
  );
}
