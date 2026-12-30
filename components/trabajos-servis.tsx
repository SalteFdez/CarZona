"use client";

import { useActionState } from "react";
import { formatearPesos } from "../lib/dinero";
import type { DetalleServis } from "../lib/servis";
import type { EstadoItem } from "../lib/servis-trabajo";
import { CampoTexto } from "./campo-texto";

export type AccionServis = (
  previo: string | null,
  formData: FormData,
) => Promise<string | null>;

const ITEM_INICIAL: EstadoItem = {
  error: null,
  errores: {},
  valores: { tipo: "mantenimiento", descripcion: "", cantidad: "1", precio: "" },
};

const cantidad = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });

export function TrabajosServis({
  servis,
  cambiar,
  agregar,
}: {
  servis: DetalleServis;
  cambiar: AccionServis;
  agregar: (previo: EstadoItem, formData: FormData) => Promise<EstadoItem>;
}) {
  const [error, enviar, enviando] = useActionState(cambiar, null);
  const enCurso = servis.estado === "en_curso";
  const boton = (
    accion: string,
    texto: string,
    itemId = "",
    etiqueta = texto,
    clase = "secundario",
  ) => (
    <form action={enviar}>
      <input type="hidden" name="servis_id" value={servis.id} />
      <input type="hidden" name="item_id" value={itemId} />
      <button
        type="submit"
        name="accion"
        value={accion}
        className={clase}
        aria-label={etiqueta}
        disabled={enviando}
      >
        {texto}
      </button>
    </form>
  );

  return (
    <>
      <section className="tarjeta trabajos">
        <h2>Trabajos y filtros</h2>
        {servis.detalle.length === 0 ? <p>Todavía no hay trabajos cargados.</p> : null}
        <ul className="detalle-items" aria-label="Trabajos">
          {servis.detalle.map((item) => (
            <li key={item.id}>
              <span>
                {item.hecho ? "✓ " : ""}
                {item.descripcion}
                <small>
                  {item.tipo === "filtro" ? "Filtro" : "Mantenimiento"} ·{" "}
                  {item.hecho ? "Hecho" : "Pendiente"} ·{" "}
                  {cantidad.format(item.cantidad)} ×{" "}
                  {formatearPesos(item.precioUnitario)}
                </small>
              </span>
              <span className="acciones">
                {formatearPesos(item.subtotal)}
                {enCurso ? (
                  <>
                    {item.hecho
                      ? boton("pendiente", "Deshacer", item.id, `Marcar pendiente: ${item.descripcion}`)
                      : boton("hecho", "Hecho", item.id, `Marcar hecho: ${item.descripcion}`)}
                    {boton("quitar", "Quitar", item.id, `Quitar: ${item.descripcion}`)}
                  </>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
        <p className="total">
          Total: <strong>{formatearPesos(servis.total)}</strong>
        </p>
        {error ? (
          <p role="alert" className="error">
            {error}
          </p>
        ) : null}
        {enCurso ? boton("terminar", "Terminar servis", "", "Terminar servis", "") : null}
        {servis.estado === "terminado" ? boton("reabrir", "Volver a en curso") : null}
      </section>
      {enCurso ? <AgregarItem servisId={servis.id} accion={agregar} /> : null}
    </>
  );
}

function AgregarItem({
  servisId,
  accion,
}: {
  servisId: string;
  accion: (previo: EstadoItem, formData: FormData) => Promise<EstadoItem>;
}) {
  const [estado, enviar, enviando] = useActionState(accion, ITEM_INICIAL);
  const { valores, errores } = estado;
  return (
    <form action={enviar}>
      <h2>Agregar trabajo o filtro</h2>
      <input type="hidden" name="servis_id" value={servisId} />
      <div className="campo">
        <label htmlFor="tipo">Tipo</label>
        <select key={valores.tipo} id="tipo" name="tipo" defaultValue={valores.tipo}>
          <option value="mantenimiento">Mantenimiento</option>
          <option value="filtro">Filtro</option>
        </select>
      </div>
      <CampoTexto
        id="descripcion"
        etiqueta="Descripción"
        autoComplete="off"
        valor={valores.descripcion}
        error={errores.descripcion}
      />
      <CampoTexto id="cantidad" etiqueta="Cantidad" valor={valores.cantidad} error={errores.cantidad} />
      <CampoTexto id="precio" etiqueta="Precio unitario" valor={valores.precio} error={errores.precio} />
      {estado.error ? (
        <p role="alert" className="error">
          {estado.error}
        </p>
      ) : null}
      <button type="submit" disabled={enviando}>
        Agregar
      </button>
    </form>
  );
}
