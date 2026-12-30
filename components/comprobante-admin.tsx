import { definirDesdeFormulario } from "../app/comprobantes/actions";
import {
  comprobanteDe,
  formatearNumero,
  type Operacion,
} from "../lib/comprobantes";
import type { Sesion } from "../lib/sesion";
import { SeccionComprobante } from "./seccion-comprobante";

// Solo el admin ve y genera comprobantes.
export async function ComprobanteAdmin({
  sesion,
  operacion,
}: {
  sesion: Sesion;
  operacion: Operacion;
}) {
  if (sesion.rol !== "admin") return null;
  const comprobante = await comprobanteDe(operacion);
  return (
    <SeccionComprobante
      operacion={
        "servisId" in operacion
          ? { campo: "servis_id", id: operacion.servisId }
          : { campo: "venta_id", id: operacion.ventaId }
      }
      comprobante={
        comprobante && {
          tipo: comprobante.tipo,
          texto: comprobante.numero
            ? `Comprobante ${formatearNumero(comprobante.numero)}`
            : "Marcado: requiere factura de ARCA.",
          pdf: comprobante.numero ? `/comprobantes/${comprobante.id}/pdf` : null,
        }
      }
      accion={definirDesdeFormulario}
    />
  );
}
