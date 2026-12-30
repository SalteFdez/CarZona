"use client";

import { useActionState } from "react";
import {
  TIPOS_PAGO,
  egresoInicial,
  type EstadoEgreso,
  type ValoresEgreso,
} from "../lib/gasto-formulario";
import { CampoMedio } from "./campo-medio";
import { CampoOpciones } from "./campo-opciones";

const TIPOS = Object.entries(TIPOS_PAGO).map(([valor, texto]) => ({ valor, texto }));

// Con la lista de empleados carga un pago; sin ella, un gasto del taller.
export function FormularioEgreso({
  accion,
  claveEnvio,
  hoy,
  empleados,
}: {
  accion: (previo: EstadoEgreso, formData: FormData) => Promise<EstadoEgreso>;
  claveEnvio: string;
  hoy: string;
  empleados?: { valor: string; texto: string }[];
}) {
  const [estado, enviar, enviando] = useActionState(
    accion,
    egresoInicial(claveEnvio, hoy),
  );
  const { valores, errores } = estado;
  const esPago = empleados !== undefined;
  const prefijo = esPago ? "pago" : "gasto";

  function entrada(
    nombre: keyof ValoresEgreso,
    etiqueta: string,
    atributos: { type?: "date"; max?: string; inputMode?: "decimal" } = {},
  ) {
    const id = `${prefijo}-${nombre}`;
    const error = errores[nombre];
    return (
      <div className="campo">
        <label htmlFor={id}>{etiqueta}</label>
        <input
          id={id}
          name={nombre}
          autoComplete="off"
          defaultValue={valores[nombre]}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `error-${id}` : undefined}
          {...atributos}
        />
        {error ? (
          <p id={`error-${id}`} className="error">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form action={enviar} aria-label={esPago ? "Pago a un empleado" : "Gasto del taller"}>
      {estado.guardado ? (
        <p role="status" className="confirmacion">
          {esPago ? "Pago guardado." : "Gasto guardado."}
        </p>
      ) : null}
      <input type="hidden" name="clave_envio" value={estado.claveEnvio} />
      {esPago ? (
        <>
          <CampoOpciones
            id="pago-empleado"
            nombre="empleado"
            etiqueta="Empleado"
            opciones={empleados}
            valor={valores.empleado}
            error={errores.empleado}
          />
          <CampoOpciones
            id="pago-tipo"
            nombre="tipo"
            etiqueta="Tipo de pago"
            opciones={TIPOS}
            valor={valores.tipo}
            error={errores.tipo}
          />
        </>
      ) : (
        entrada("concepto", "Concepto")
      )}
      {entrada("monto", "Monto", { inputMode: "decimal" })}
      {entrada("fecha", "Fecha", { type: "date", max: hoy })}
      <CampoMedio id={`${prefijo}-medio`} valor={valores.medio} error={errores.medio} />
      {estado.error ? (
        <p role="alert" className="error">
          {estado.error}
        </p>
      ) : null}
      <button type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : esPago ? "Guardar pago" : "Guardar gasto"}
      </button>
    </form>
  );
}
