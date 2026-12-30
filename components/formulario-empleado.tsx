"use client";

import { useActionState } from "react";
import { EMPLEADO_INICIAL, type EstadoEmpleado } from "../lib/acceso";
import { CampoTexto } from "./campo-texto";

export function FormularioEmpleado({
  accion,
}: {
  accion: (
    previo: EstadoEmpleado,
    formData: FormData,
  ) => Promise<EstadoEmpleado>;
}) {
  const [estado, enviar, enviando] = useActionState(accion, EMPLEADO_INICIAL);
  const { errores, valores } = estado;
  return (
    <form action={enviar}>
      <h2>Dar acceso a un empleado</h2>
      {estado.guardado ? (
        <p role="status" className="confirmacion">
          {estado.guardado} ya puede ingresar.
        </p>
      ) : null}
      <CampoTexto
        id="nombre"
        etiqueta="Nombre"
        autoComplete="off"
        valor={valores.nombre}
        error={errores.nombre}
      />
      <CampoTexto
        id="email"
        etiqueta="Email"
        tipo="email"
        autoComplete="off"
        valor={valores.email}
        error={errores.email}
      />
      <CampoTexto
        id="contrasena"
        etiqueta="Contraseña inicial"
        tipo="password"
        autoComplete="new-password"
        valor=""
        error={errores.contrasena}
      />
      <div className="campo">
        <label htmlFor="rol">Rol</label>
        <select id="rol" name="rol" key={valores.rol} defaultValue={valores.rol}>
          <option value="empleado">Empleado</option>
          <option value="admin">Admin</option>
        </select>
        {errores.rol ? <p className="error">{errores.rol}</p> : null}
      </div>
      <button type="submit" disabled={enviando}>
        Dar acceso
      </button>
    </form>
  );
}
