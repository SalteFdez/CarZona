import type { Confirmacion } from "./registro";

export type Valores = {
  nombre: string;
  telefono: string;
  patente: string;
  marca: string;
  modelo: string;
  consentimiento: boolean;
  consentimientoWhatsapp: boolean;
};

export type Campo = keyof Valores;

export type Errores = Partial<Record<Campo, string>>;

export type EstadoRegistro = {
  confirmacion: Confirmacion | null;
  errores: Errores;
  valores: Valores;
};

export const VALORES_VACIOS: Valores = {
  nombre: "",
  telefono: "",
  patente: "",
  marca: "",
  modelo: "",
  consentimiento: false,
  consentimientoWhatsapp: false,
};

export const ESTADO_INICIAL: EstadoRegistro = {
  confirmacion: null,
  errores: {},
  valores: VALORES_VACIOS,
};

const OBLIGATORIOS = ["nombre", "telefono", "patente", "marca", "modelo"] as const;

const MENSAJES_OBLIGATORIOS: Record<(typeof OBLIGATORIOS)[number], string> = {
  nombre: "Falta el nombre.",
  telefono: "Falta el teléfono.",
  patente: "Falta la patente.",
  marca: "Falta la marca.",
  modelo: "Falta el modelo.",
};

// Mayúsculas, sin espacios ni guiones: "ab 123 cd" y "AB-123-CD" son AB123CD.
export function normalizarPatente(patente: string): string {
  return patente.toUpperCase().replace(/[\s-]/g, "");
}

// Un texto con solo espacios (o una patente con solo guiones) cuenta como vacío.
// Se muestran todos los faltantes juntos.
export function validarRegistro(valores: Valores): Errores {
  const errores: Errores = {};
  for (const campo of OBLIGATORIOS) {
    const texto =
      campo === "patente"
        ? normalizarPatente(valores.patente)
        : valores[campo].trim();
    if (texto === "") {
      errores[campo] = MENSAJES_OBLIGATORIOS[campo];
    }
  }
  if (!valores.consentimiento) {
    errores.consentimiento = "Falta marcar el consentimiento del cliente.";
  }
  return errores;
}
