import { esDiaRegistrable, formatearDia, hoyEnArgentina, limitesDelMes, sumarDias } from "./dias";

export const TIPOS_PERIODO = { semana: "Semana", mes: "Mes", anio: "Año" } as const;
export type TipoPeriodo = keyof typeof TIPOS_PERIODO;

export type Periodo = {
  tipo: TipoPeriodo;
  dia: string;
  desde: string;
  hasta: string;
  titulo: string;
  // Un día del período vecino, o null si es futuro o anterior a 2020.
  anterior: string | null;
  siguiente: string | null;
  enCurso: boolean;
};

const mesLargo = new Intl.DateTimeFormat("es-AR", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

function limites(tipo: TipoPeriodo, dia: string): { desde: string; hasta: string } {
  if (tipo === "mes") return limitesDelMes(dia.slice(0, 7));
  if (tipo === "anio") {
    const anio = dia.slice(0, 4);
    return { desde: `${anio}-01-01`, hasta: `${anio}-12-31` };
  }
  // getUTCDay: 0 es domingo. La semana va de lunes a domingo.
  const desdeLunes = (new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7;
  const desde = sumarDias(dia, -desdeLunes);
  return { desde, hasta: sumarDias(desde, 6) };
}

function titulo(tipo: TipoPeriodo, desde: string, hasta: string): string {
  if (tipo === "anio") return `Año ${desde.slice(0, 4)}`;
  if (tipo === "semana") return `Semana del ${formatearDia(desde)} al ${formatearDia(hasta)}`;
  const mes = mesLargo.format(new Date(`${desde}T00:00:00Z`));
  return mes[0].toUpperCase() + mes.slice(1);
}

// Lee los parámetros de la dirección. Devuelve null si alguno no es válido.
export function leerPeriodo(
  tipo: unknown,
  dia: unknown,
  hoy = hoyEnArgentina(),
): Periodo | null {
  if (typeof tipo !== "string" || !Object.hasOwn(TIPOS_PERIODO, tipo)) return null;
  if (!esDiaRegistrable(dia, hoy)) return null;
  const elegido = tipo as TipoPeriodo;
  const { desde, hasta } = limites(elegido, dia);
  const anterior = sumarDias(desde, -1);
  const siguiente = sumarDias(hasta, 1);
  return {
    tipo: elegido,
    dia,
    desde,
    hasta,
    titulo: titulo(elegido, desde, hasta),
    anterior: esDiaRegistrable(anterior, hoy) ? anterior : null,
    siguiente: esDiaRegistrable(siguiente, hoy) ? siguiente : null,
    enCurso: hasta >= hoy,
  };
}

// Para las pantallas: sin parámetros, o con parámetros inválidos, muestra el mes actual.
export function periodoOActual(tipo: unknown, dia: unknown): Periodo {
  const hoy = hoyEnArgentina();
  return leerPeriodo(tipo, dia ?? hoy, hoy) ?? leerPeriodo("mes", hoy, hoy)!;
}
