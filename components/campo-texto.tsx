import type { HTMLInputTypeAttribute } from "react";

export function CampoTexto({
  id,
  etiqueta,
  tipo = "text",
  autoComplete,
  valor,
  error,
}: {
  id: string;
  etiqueta: string;
  tipo?: HTMLInputTypeAttribute;
  autoComplete?: string;
  valor: string;
  error?: string;
}) {
  const idError = `error-${id}`;
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input
        id={id}
        name={id}
        type={tipo}
        autoComplete={autoComplete}
        defaultValue={valor}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? idError : undefined}
      />
      {error ? (
        <p id={idError} className="error">
          {error}
        </p>
      ) : null}
    </div>
  );
}
