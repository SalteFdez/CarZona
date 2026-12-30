"use client";

import { useActionState } from "react";
import { formatearPesos } from "../lib/dinero";
import { CampoMedio } from "./campo-medio";

export type EstadoCobro = { error: string | null; medio: string };

export function CobroServis({
  servisId,
  total,
  accion,
}: {
  servisId: string;
  total: number;
  accion: (previo: EstadoCobro, formData: FormData) => Promise<EstadoCobro>;
}) {
  const [estado, enviar, enviando] = useActionState(accion, {
    error: null,
    medio: "",
  });
  return (
    <form action={enviar}>
      <h2>Cobrar y entregar</h2>
      <input type="hidden" name="servis_id" value={servisId} />
      <input type="hidden" name="total" value={total.toFixed(2)} />
      <p className="total">
        A cobrar: <strong>{formatearPesos(total)}</strong>
      </p>
      <CampoMedio valor={estado.medio} />
      {estado.error ? (
        <p role="alert" className="error">
          {estado.error}
        </p>
      ) : null}
      <button type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : "Cobrar y entregar"}
      </button>
    </form>
  );
}
