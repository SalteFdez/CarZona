"use client";

import { useActionState } from "react";
import type { Empleado } from "../lib/empleados";

export type AccionAcceso = (
  previo: string | null,
  formData: FormData,
) => Promise<string | null>;

export function ListaEmpleados({
  empleados,
  propioId,
  accion,
}: {
  empleados: Empleado[];
  propioId: string;
  accion: AccionAcceso;
}) {
  const [error, enviar, enviando] = useActionState(accion, null);
  return (
    <section>
      {error ? (
        <p role="alert" className="error">
          {error}
        </p>
      ) : null}
      <ul className="lista">
        {empleados.map((empleado) => (
          <li key={empleado.id}>
            <div>
              <strong>{empleado.nombre}</strong>
              <p>
                {empleado.rol === "admin" ? "Admin" : "Empleado"}
                {empleado.activo ? "" : " · Sin acceso"}
              </p>
            </div>
            {empleado.id === propioId ? null : (
              <form action={enviar}>
                <input type="hidden" name="empleadoId" value={empleado.id} />
                <input
                  type="hidden"
                  name="activo"
                  value={String(!empleado.activo)}
                />
                <button
                  type="submit"
                  className="secundario"
                  disabled={enviando}
                  aria-label={`${empleado.activo ? "Desactivar" : "Reactivar"} a ${empleado.nombre}`}
                >
                  {empleado.activo ? "Desactivar" : "Reactivar"}
                </button>
              </form>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
