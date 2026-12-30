"use client";

import { formatearDia } from "../lib/dias";
import { formatearPesos } from "../lib/dinero";
import { TIPOS_PAGO } from "../lib/gasto-formulario";
import type { Egreso } from "../lib/gastos";
import { MEDIOS } from "../lib/medios";

export function ListaEgresos({
  egresos,
  accion,
}: {
  egresos: Egreso[];
  accion: (formData: FormData) => Promise<void>;
}) {
  return (
    <ul className="lista" aria-label="Gastos y pagos del mes">
      {egresos.map((egreso) => {
        const nombre =
          egreso.origen === "gasto"
            ? egreso.concepto
            : `${TIPOS_PAGO[egreso.tipo!]} de ${egreso.empleadoNombre}`;
        return (
          <li key={egreso.id} className={egreso.anulado ? "anulado" : undefined}>
            <div>
              <strong>{formatearPesos(egreso.monto)}</strong> · {nombre}
              <p>
                {formatearDia(egreso.fecha)} · {MEDIOS[egreso.medio]}
                {egreso.anulado ? " · Anulado" : ""}
              </p>
            </div>
            {egreso.anulado ? null : (
              <form
                action={accion}
                onSubmit={(evento) => {
                  if (!window.confirm(`¿Anular "${nombre}"? No se puede deshacer.`)) {
                    evento.preventDefault();
                  }
                }}
              >
                <input type="hidden" name="origen" value={egreso.origen} />
                <input type="hidden" name="id" value={egreso.id} />
                <button type="submit" className="secundario" aria-label={`Anular ${nombre}`}>
                  Anular
                </button>
              </form>
            )}
          </li>
        );
      })}
    </ul>
  );
}
