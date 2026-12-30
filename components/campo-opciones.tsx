export function CampoOpciones({
  id,
  nombre,
  etiqueta,
  opciones,
  valor,
  error,
}: {
  id: string;
  nombre: string;
  etiqueta: string;
  opciones: { valor: string; texto: string }[];
  valor: string;
  error?: string | null;
}) {
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      {/* key: al volver con errores, React reinicia el select al valor que devolvió la acción. */}
      <select
        key={valor}
        id={id}
        name={nombre}
        defaultValue={valor}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `error-${id}` : undefined}
      >
        <option value="">Elegir…</option>
        {opciones.map((opcion) => (
          <option key={opcion.valor} value={opcion.valor}>
            {opcion.texto}
          </option>
        ))}
      </select>
      {error ? (
        <p id={`error-${id}`} className="error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
