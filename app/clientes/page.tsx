import { redirect } from "next/navigation";
import { BuscadorVehiculo } from "../../components/buscador-vehiculo";
import { buscarVehiculos, esUuid } from "../../lib/busqueda";
import { exigirEmpleado } from "../../lib/sesion";

export const metadata = { title: "Clientes" };

export default async function PaginaClientes({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await exigirEmpleado();
  const { q, cliente } = await searchParams;
  // El buscador vuelve acá con el cliente elegido.
  if (esUuid(cliente)) redirect(`/clientes/${cliente}`);

  const texto = typeof q === "string" ? q : "";
  return (
    <main>
      <h1>Clientes</h1>
      <BuscadorVehiculo
        ruta="/clientes"
        texto={texto}
        resultados={await buscarVehiculos(texto)}
      />
    </main>
  );
}
