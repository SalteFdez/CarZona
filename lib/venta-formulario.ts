import type { ErroresItem } from "./presupuesto-formulario";

export type EstadoVenta = {
  error: string | null;
  errorMedio: string | null;
  erroresItems: Record<string, ErroresItem>;
  medio: string;
};

export const ESTADO_INICIAL_VENTA: EstadoVenta = {
  error: null,
  errorMedio: null,
  erroresItems: {},
  medio: "",
};
