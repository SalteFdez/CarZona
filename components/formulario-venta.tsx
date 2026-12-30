"use client";

import { useActionState } from "react";
import { ESTADO_INICIAL_VENTA, type EstadoVenta } from "../lib/venta-formulario";
import { CampoMedio } from "./campo-medio";
import { EditorItems } from "./editor-items";

export function FormularioVenta({
  accion,
  claveEnvio,
}: {
  accion: (previo: EstadoVenta, formData: FormData) => Promise<EstadoVenta>;
  claveEnvio: string;
}) {
  const [estado, enviar, enviando] = useActionState(accion, ESTADO_INICIAL_VENTA);

  return (
    <form action={enviar}>
      <input type="hidden" name="clave_envio" value={claveEnvio} />
      <EditorItems erroresItems={estado.erroresItems} />
      <CampoMedio valor={estado.medio} error={estado.errorMedio} />
      {estado.error ? (
        <p role="alert" className="error">
          {estado.error}
        </p>
      ) : null}
      <button type="submit" disabled={enviando}>
        {enviando ? "Cobrando…" : "Cobrar"}
      </button>
    </form>
  );
}
