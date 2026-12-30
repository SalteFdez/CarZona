"use client";

import { useRef, useState } from "react";
import { formatearPesos, totalEnVivo } from "../lib/dinero";
import type { ErroresItem, ItemCargado } from "../lib/presupuesto-formulario";

type CampoItem = "descripcion" | "cantidad" | "precio";

const CAMPOS: { campo: CampoItem; etiqueta: string }[] = [
  { campo: "descripcion", etiqueta: "Descripción" },
  { campo: "cantidad", etiqueta: "Cantidad" },
  { campo: "precio", etiqueta: "Precio unitario" },
];

function itemVacio(numero: number): ItemCargado {
  return { clave: String(numero), descripcion: "", cantidad: "1", precio: "" };
}

// Ítems con total en vivo, para usar dentro de un <form>. Se leen con leerItems.
export function EditorItems({
  erroresItems,
}: {
  erroresItems: Record<string, ErroresItem>;
}) {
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
    <>
      {items.map((item, i) => (
        <fieldset key={item.clave} className="item">
          <legend>Ítem {i + 1}</legend>
          <input type="hidden" name="clave" value={item.clave} />
          {CAMPOS.map(({ campo, etiqueta }) => {
            const id = `${campo}-${item.clave}`;
            const error = erroresItems[item.clave]?.[campo];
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
    </>
  );
}
