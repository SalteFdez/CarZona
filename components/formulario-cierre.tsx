"use client";

import { useActionState, useState } from "react";
import { formatearPesos, leerDecimal } from "../lib/dinero";

export type EstadoCierre = {
  guardado: boolean;
  error: string | null;
  errores: { saldo?: string; contado?: string };
};

const INICIAL: EstadoCierre = { guardado: false, error: null, errores: {} };

export function FormularioCierre({
  dia,
  saldo: saldoInicial,
  contado: contadoInicial,
  efectivoDelDia,
  yaCerrado,
  accion,
}: {
  dia: string;
  saldo: string;
  contado: string;
  efectivoDelDia: number;
  yaCerrado: boolean;
  accion: (previo: EstadoCierre, formData: FormData) => Promise<EstadoCierre>;
}) {
  const [estado, enviar, enviando] = useActionState(accion, INICIAL);
  const [saldo, setSaldo] = useState(saldoInicial);
  const [contado, setContado] = useState(contadoInicial);

  // Orientativo: el que se guarda lo calcula la base.
  const saldoLeido = leerDecimal(saldo);
  const contadoLeido = leerDecimal(contado);
  const esperado = saldoLeido === null ? null : Number(saldoLeido) + efectivoDelDia;

  const campo = (
    nombre: "saldo" | "contado",
    etiqueta: string,
    valor: string,
    cambiar: (valor: string) => void,
  ) => {
    const error = estado.errores[nombre];
    return (
      <div className="campo">
        <label htmlFor={nombre}>{etiqueta}</label>
        <input
          id={nombre}
          name={nombre}
          inputMode="decimal"
          autoComplete="off"
          value={valor}
          onChange={(evento) => cambiar(evento.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `error-${nombre}` : undefined}
        />
        {error ? (
          <p id={`error-${nombre}`} className="error">
            {error}
          </p>
        ) : null}
      </div>
    );
  };

  return (
    <form action={enviar}>
      <h2>{yaCerrado ? "Volver a cerrar" : "Cerrar la caja"}</h2>
      <input type="hidden" name="dia" value={dia} />
      {campo("saldo", "Efectivo al empezar el día", saldo, setSaldo)}
      {esperado === null ? null : (
        <p>
          Efectivo esperado: <strong>{formatearPesos(esperado)}</strong>
        </p>
      )}
      {campo("contado", "Efectivo contado", contado, setContado)}
      {esperado === null || contadoLeido === null ? null : (
        <p className="total">
          Diferencia: {formatearPesos(Math.round((Number(contadoLeido) - esperado) * 100) / 100)}
        </p>
      )}
      {estado.error ? (
        <p role="alert" className="error">
          {estado.error}
        </p>
      ) : null}
      {estado.guardado ? <p role="status">Cierre guardado.</p> : null}
      <button type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : yaCerrado ? "Volver a cerrar" : "Cerrar la caja"}
      </button>
    </form>
  );
}
