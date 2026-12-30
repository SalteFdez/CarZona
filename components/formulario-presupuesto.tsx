"use client";

import { useActionState } from "react";
import {
  ESTADO_INICIAL_PRESUPUESTO,
  type EstadoPresupuesto,
} from "../lib/presupuesto-formulario";
import { EditorItems } from "./editor-items";

export type AccionPresupuesto = (
  previo: EstadoPresupuesto,
  formData: FormData,
) => Promise<EstadoPresupuesto>;

export function FormularioPresupuesto({
  accion,
  clienteId,
  vehiculoId,
}: {
  accion: AccionPresupuesto;
  clienteId: string;
  vehiculoId: string;
}) {
  const [estado, enviar, enviando] = useActionState(
    accion,
    ESTADO_INICIAL_PRESUPUESTO,
  );

  return (
    <form action={enviar}>
      <input type="hidden" name="cliente_id" value={clienteId} />
      <input type="hidden" name="vehiculo_id" value={vehiculoId} />
      <EditorItems erroresItems={estado.erroresItems} />
      {estado.error ? (
        <p role="alert" className="error">
          {estado.error}
        </p>
      ) : null}
      <button type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : "Guardar presupuesto"}
      </button>
    </form>
  );
}
