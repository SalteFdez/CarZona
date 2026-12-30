import Link from "next/link";
import { TIPOS_PERIODO, type Periodo } from "../lib/periodos";

export function SelectorPeriodo({ ruta, periodo }: { ruta: string; periodo: Periodo }) {
  const enlace = (tipo: string, dia: string) => `${ruta}?tipo=${tipo}&dia=${dia}`;
  return (
    <nav aria-label="Período" className="tarjeta periodo">
      <div>
        {Object.entries(TIPOS_PERIODO).map(([tipo, nombre]) => (
          <Link
            key={tipo}
            href={enlace(tipo, periodo.dia)}
            prefetch={false}
            aria-current={tipo === periodo.tipo ? "true" : undefined}
          >
            {nombre}
          </Link>
        ))}
      </div>
      <h2>{periodo.titulo}</h2>
      <div>
        {periodo.anterior ? (
          <Link href={enlace(periodo.tipo, periodo.anterior)} prefetch={false}>
            ← Anterior
          </Link>
        ) : (
          <span />
        )}
        {periodo.siguiente ? (
          <Link href={enlace(periodo.tipo, periodo.siguiente)} prefetch={false}>
            Siguiente →
          </Link>
        ) : null}
      </div>
      {periodo.enCurso ? <p>Este período todavía no terminó.</p> : null}
    </nav>
  );
}
