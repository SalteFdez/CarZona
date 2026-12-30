export const MEDIOS = {
  efectivo: "Efectivo",
  transferencia: "Transferencia",
  tarjeta: "Tarjeta",
} as const;

export type Medio = keyof typeof MEDIOS;

export function esMedio(valor: unknown): valor is Medio {
  return typeof valor === "string" && Object.hasOwn(MEDIOS, valor);
}
