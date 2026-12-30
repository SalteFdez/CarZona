"use client";

import { useActionState } from "react";
import { CampoTexto } from "./campo-texto";
import { Confirmacion } from "./confirmacion";
import {
  ESTADO_INICIAL,
  type EstadoRegistro,
} from "../lib/validacion";

export type AccionRegistro = (
  previo: EstadoRegistro,
  formData: FormData,
) => Promise<EstadoRegistro>;

export function FormularioRegistro({ accion }: { accion: AccionRegistro }) {
  const [estado, enviar] = useActionState(accion, ESTADO_INICIAL);
  const { errores, valores } = estado;

  return (
    <main>
      {estado.confirmacion ? (
        <Confirmacion confirmacion={estado.confirmacion} />
      ) : null}

      <form action={enviar}>
        <h1>Registrar cliente y vehículo</h1>

        <CampoTexto
          id="nombre"
          etiqueta="Nombre"
          autoComplete="off"
          valor={valores.nombre}
          error={errores.nombre}
        />

        <CampoTexto
          id="telefono"
          etiqueta="Teléfono"
          tipo="tel"
          autoComplete="off"
          valor={valores.telefono}
          error={errores.telefono}
        />

        <CampoTexto
          id="patente"
          etiqueta="Patente"
          valor={valores.patente}
          error={errores.patente}
        />

        <CampoTexto
          id="marca"
          etiqueta="Marca"
          valor={valores.marca}
          error={errores.marca}
        />

        <CampoTexto
          id="modelo"
          etiqueta="Modelo"
          valor={valores.modelo}
          error={errores.modelo}
        />

        <label className="consentimiento">
          <input
            name="consentimiento"
            type="checkbox"
            defaultChecked={valores.consentimiento}
            aria-invalid={errores.consentimiento ? true : undefined}
            aria-describedby={
              errores.consentimiento ? "error-consentimiento" : undefined
            }
          />
          <span>El cliente dio su consentimiento para guardar sus datos</span>
        </label>
        {errores.consentimiento ? (
          <p id="error-consentimiento" className="error">
            {errores.consentimiento}
          </p>
        ) : null}

        <label className="consentimiento">
          <input
            name="consentimiento_whatsapp"
            type="checkbox"
            defaultChecked={valores.consentimientoWhatsapp}
          />
          <span>Acepta recibir avisos por WhatsApp (opcional)</span>
        </label>

        <button type="submit">Guardar</button>
      </form>
    </main>
  );
}
