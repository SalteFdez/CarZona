import { MEDIOS } from "../lib/medios";
import { CampoOpciones } from "./campo-opciones";

const OPCIONES = Object.entries(MEDIOS).map(([valor, texto]) => ({ valor, texto }));

export function CampoMedio({
  id = "medio",
  valor,
  error,
}: {
  id?: string;
  valor: string;
  error?: string | null;
}) {
  return (
    <CampoOpciones
      id={id}
      nombre="medio"
      etiqueta="Medio de pago"
      opciones={OPCIONES}
      valor={valor}
      error={error}
    />
  );
}
