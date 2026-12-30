"use client";

import { useActionState } from "react";

export function SeccionComprobante({
  operacion,
  comprobante,
  accion,
}: {
  operacion: { campo: "servis_id" | "venta_id"; id: string };
  // Ya resuelto en el servidor: el enlace al PDF si es X, o la marca de ARCA.
  comprobante: { tipo: "X" | "ARCA"; texto: string; pdf: string | null } | null;
  accion: (previo: string | null, formData: FormData) => Promise<string | null>;
}) {
  const [error, enviar, enviando] = useActionState(accion, null);
  return (
    <form action={enviar}>
      <h2>Comprobante</h2>
      <input type="hidden" name={operacion.campo} value={operacion.id} />
      {comprobante ? <p role="status">{comprobante.texto}</p> : null}
      {comprobante?.pdf ? (
        <a className="boton" href={comprobante.pdf} target="_blank" rel="noreferrer">
          Abrir PDF
        </a>
      ) : (
        <button type="submit" name="tipo" value="X" disabled={enviando}>
          Generar comprobante X
        </button>
      )}
      {comprobante ? null : (
        <p>
          <button
            type="submit"
            name="tipo"
            value="ARCA"
            className="secundario"
            disabled={enviando}
          >
            Requiere factura de ARCA
          </button>
        </p>
      )}
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : null}
    </form>
  );
}
