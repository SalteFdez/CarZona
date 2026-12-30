"use client";

import { useActionState } from "react";
import { formatearPesos } from "../lib/dinero";
import { formatearFecha } from "../lib/fechas";
import type { PresupuestoDisponible } from "../lib/servis";
import { ingresoInicial, type EstadoIngreso } from "../lib/servis-formulario";
import { CampoTexto } from "./campo-texto";

export function FormularioIngreso({
  accion,
  clienteId,
  vehiculoId,
  presupuestos,
  presupuestoElegido,
  mecanicos,
}: {
  accion: (previo: EstadoIngreso, formData: FormData) => Promise<EstadoIngreso>;
  clienteId: string;
  vehiculoId: string;
  presupuestos: PresupuestoDisponible[];
  presupuestoElegido: string;
  mecanicos: { id: string; nombre: string }[];
}) {
  const [estado, enviar, enviando] = useActionState(
    accion,
    ingresoInicial(presupuestoElegido),
  );
  const { errores, valores } = estado;
  return (
    <form action={enviar}>
      <input type="hidden" name="cliente_id" value={clienteId} />
      <input type="hidden" name="vehiculo_id" value={vehiculoId} />

      <div className="campo">
        <label htmlFor="presupuesto">Presupuesto</label>
        <select
          key={`p-${valores.presupuesto}`}
          id="presupuesto"
          name="presupuesto"
          defaultValue={valores.presupuesto}
        >
          <option value="">Sin presupuesto</option>
          {presupuestos.map((p) => (
            <option key={p.id} value={p.id}>
              {formatearFecha(p.creadoEl)} · {formatearPesos(p.total)}
            </option>
          ))}
        </select>
      </div>

      <div className="campo">
        <label htmlFor="mecanico">Mecánico</label>
        <select
          key={`m-${valores.mecanico}`}
          id="mecanico"
          name="mecanico"
          defaultValue={valores.mecanico}
          aria-invalid={errores.mecanico ? true : undefined}
          aria-describedby={errores.mecanico ? "error-mecanico" : undefined}
        >
          <option value="">Elegir…</option>
          {mecanicos.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nombre}
            </option>
          ))}
        </select>
        {errores.mecanico ? (
          <p id="error-mecanico" className="error">
            {errores.mecanico}
          </p>
        ) : null}
      </div>

      <CampoTexto
        id="listo"
        etiqueta="Va a estar listo"
        tipo="datetime-local"
        valor={valores.listo}
        error={errores.listo}
      />

      {estado.error ? (
        <p role="alert" className="error">
          {estado.error}
        </p>
      ) : null}
      <button type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : "Ingresar a servis"}
      </button>
    </form>
  );
}
