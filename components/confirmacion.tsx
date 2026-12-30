import type { Confirmacion as DatosConfirmacion } from "../lib/registro";

export function Confirmacion({
  confirmacion,
}: {
  confirmacion: DatosConfirmacion;
}) {
  return (
    <section className="confirmacion">
      <h2>Registro guardado</h2>
      <p>
        Cliente: <strong>{confirmacion.cliente.nombre}</strong>
      </p>
      <p>
        Patente: <strong>{confirmacion.vehiculo.patente}</strong>
      </p>
    </section>
  );
}
