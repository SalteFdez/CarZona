"use client";

import { useActionState } from "react";
import { LOGIN_INICIAL, type EstadoLogin } from "../lib/acceso";
import { CampoTexto } from "./campo-texto";

export function FormularioLogin({
  accion,
}: {
  accion: (previo: EstadoLogin, formData: FormData) => Promise<EstadoLogin>;
}) {
  const [estado, enviar, enviando] = useActionState(accion, LOGIN_INICIAL);
  return (
    <main>
      <form action={enviar}>
        <h1>Ingresar</h1>
        {estado.error ? (
          <p role="alert" className="error">
            {estado.error}
          </p>
        ) : null}
        <CampoTexto
          id="email"
          etiqueta="Email"
          tipo="email"
          autoComplete="username"
          valor={estado.email}
        />
        <CampoTexto
          id="contrasena"
          etiqueta="Contraseña"
          tipo="password"
          autoComplete="current-password"
          valor=""
        />
        <button type="submit" disabled={enviando}>
          Ingresar
        </button>
      </form>
    </main>
  );
}
