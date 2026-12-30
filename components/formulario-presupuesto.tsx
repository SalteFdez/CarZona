"use client";

import { useActionState, useRef, useState } from "react";
import { formatearPesos, totalEnVivo } from "../lib/dinero";
import {
  ESTADO_INICIAL_PRESUPUESTO,
  type EstadoPresupuesto,
  type ItemCargado,
} from "../lib/presupuesto-formulario";

export type AccionPresupuesto = (
  previo: EstadoPresupuesto,
  formData: FormData,
) => Promise<EstadoPresupuesto>;

type CampoItem = "descripcion" | "cantidad" | "precio";

const CAMPOS: { campo: CampoItem; etiqueta: string }[] = [
  { campo: "descripcion", etiqueta: "Descripción" },
  { campo: "cantidad", etiqueta: "Cantidad" },
  { campo: "precio", etiqueta: "Precio unitario" },
];

function itemVacio(numero: number): ItemCargado {
  return { clave: String(numero), descripcion: "", cantidad: "1", precio: "" };
}

export function FormularioPresupuesto({
  accion,
  clienteId,
  vehiculoId,
}: {
  accion: AccionPresupuesto;
  clienteId: string;
  vehiculoId: string;
}) {
  const [estado, enviar, enviando] = useActionState(
    accion,
    ESTADO_INICIAL_PRESUPUESTO,
  );
  const siguiente = useRef(1);
  const [items, setItems] = useState<ItemCargado[]>([itemVacio(0)]);

  function cambiar(clave: string, campo: CampoItem, valor: string) {
    setItems((previos) =>
      previos.map((item) =>
        item.clave === clave ? { ...item, [campo]: valor } : item,
      ),
    );
  }

  function agregar() {
    const nuevo = itemVacio(siguiente.current++);
    setItems((previos) => [...previos, nuevo]);
  }

  return (
    <form action={enviar}>
      <input type="hidden" name="cliente_id" value={clienteId} />
      <input type="hidden" name="vehiculo_id" value={vehiculoId} />

      {items.map((item, i) => (
        <fieldset key={item.clave} className="item">
          <legend>Ítem {i + 1}</legend>
          <input type="hidden" name="clave" value={item.clave} />
          {CAMPOS.map(({ campo, etiqueta }) => {
            const id = `${campo}-${item.clave}`;
            const error = estado.erroresItems[item.clave]?.[campo];
            return (
              <div key={campo} className="campo">
                <label htmlFor={id}>{etiqueta}</label>
                <input
                  id={id}
                  name={campo}
                  type="text"
                  inputMode={campo === "descripcion" ? undefined : "decimal"}
                  autoComplete="off"
                  value={item[campo]}
                  onChange={(e) => cambiar(item.clave, campo, e.target.value)}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `error-${id}` : undefined}
                />
                {error ? (
                  <p id={`error-${id}`} className="error">
                    {error}
                  </p>
                ) : null}
              </div>
            );
          })}
          {items.length > 1 ? (
            <button
              type="button"
              className="secundario"
              aria-label={`Quitar ítem ${i + 1}`}
              onClick={() =>
                setItems((previos) =>
                  previos.filter((otro) => otro.clave !== item.clave),
                )
              }
            >
              Quitar
            </button>
          ) : null}
        </fieldset>
      ))}

      <button type="button" className="secundario" onClick={agregar}>
        Agregar ítem
      </button>

      <p className="total">
        Total: <output>{formatearPesos(totalEnVivo(items))}</output>
      </p>

      {estado.error ? (
        <p role="alert" className="error">
          {estado.error}
        </p>
      ) : null}
      <button type="submit" disabled={enviando}>
        {enviando ? "Guardando…" : "Guardar presupuesto"}
      </button>
    </form>
  );
}
