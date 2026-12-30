import { esUuid } from "./busqueda";
import { formatearPesos } from "./dinero";
import { formatearFechaYHora } from "./fechas";
import { MEDIOS } from "./medios";
import { obtenerPago } from "./pagos";
import { DocumentoPdf, type Columna } from "./pdf";
import { obtenerServis } from "./servis";
import { supabase } from "./supabase";
import { obtenerVenta } from "./ventas";

export type TipoComprobante = "X" | "ARCA";
export type Operacion = { servisId: string } | { ventaId: string };

export type Comprobante = {
  id: string;
  tipo: TipoComprobante;
  numero: number | null;
  servisId: string | null;
  ventaId: string | null;
  creadoEl: string;
};

// Reglas que rechaza la base (CZ13x); el mensaje ya está escrito para mostrarse.
export class ComprobanteRechazadoError extends Error {}

function aComprobante(fila: Record<string, unknown>): Comprobante {
  return {
    id: fila.id as string,
    tipo: fila.tipo as TipoComprobante,
    numero: fila.numero as number | null,
    servisId: fila.servis_id as string | null,
    ventaId: fila.venta_id as string | null,
    creadoEl: fila.created_at as string,
  };
}

export function formatearNumero(numero: number): string {
  return `X-${String(numero).padStart(8, "0")}`;
}

export async function definirComprobante(
  tipo: TipoComprobante,
  operacion: Operacion,
  emitidoPor: string | null,
): Promise<void> {
  const { error } = await supabase.rpc("definir_comprobante", {
    p_tipo: tipo,
    p_servis_id: "servisId" in operacion ? operacion.servisId : null,
    p_venta_id: "ventaId" in operacion ? operacion.ventaId : null,
    p_emitido_por: emitidoPor,
  });
  if (!error) return;
  if (error.code?.startsWith("CZ13")) throw new ComprobanteRechazadoError(error.message);
  throw new Error(error.message);
}

export async function comprobanteDe(operacion: Operacion): Promise<Comprobante | null> {
  const [columna, id] =
    "servisId" in operacion
      ? ["servis_id", operacion.servisId]
      : ["venta_id", operacion.ventaId];
  const { data, error } = await supabase
    .from("comprobantes")
    .select("*")
    .eq(columna, id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? aComprobante(data) : null;
}

export async function listarComprobantes(): Promise<Comprobante[]> {
  const { data, error } = await supabase
    .from("comprobantes")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(error.message);
  return data.map(aComprobante);
}

const COLUMNAS: Columna[] = [
  { ancho: 0.46 },
  { ancho: 0.12, derecha: true },
  { ancho: 0.21, derecha: true },
  { ancho: 0.21, derecha: true },
];
const cantidad = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });

// Arma el PDF con los datos guardados: un servis entregado y una venta ya no se modifican.
export async function pdfComprobanteX(
  id: unknown,
): Promise<{ bytes: Uint8Array<ArrayBuffer>; nombre: string } | null> {
  if (!esUuid(id)) return null;
  const { data, error } = await supabase
    .from("comprobantes")
    .select("*")
    .eq("id", id)
    .eq("tipo", "X")
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const comprobante = aComprobante(data);

  const [servis, pago, venta] = await Promise.all([
    comprobante.servisId ? obtenerServis(comprobante.servisId) : null,
    comprobante.servisId ? obtenerPago(comprobante.servisId) : null,
    comprobante.ventaId ? obtenerVenta(comprobante.ventaId) : null,
  ]);
  const operacion = servis
    ? { items: servis.detalle, total: pago!.monto, medio: pago!.medio }
    : { items: venta!.items, total: venta!.total, medio: venta!.medio };

  const numero = formatearNumero(comprobante.numero!);
  const pdf = await DocumentoPdf.crear(`Comprobante ${numero}`);
  pdf.titulo("CarZona");
  pdf.texto(`Comprobante ${numero}`, true);
  pdf.texto("Documento no válido como factura");
  pdf.texto(`Fecha: ${formatearFechaYHora(comprobante.creadoEl)}`);
  pdf.linea();
  if (servis) {
    pdf.texto(`Cliente: ${servis.clienteNombre}`);
    pdf.texto(`Vehículo: ${servis.marca} ${servis.modelo} · ${servis.patente}`);
  } else {
    pdf.texto("Cliente: consumidor final");
  }
  pdf.texto(`Medio de pago: ${MEDIOS[operacion.medio]}`);
  pdf.espacio(8);
  pdf.fila(["Descripción", "Cantidad", "Precio", "Subtotal"], COLUMNAS, true);
  pdf.linea();
  for (const item of operacion.items) {
    pdf.fila(
      [
        item.descripcion,
        cantidad.format(item.cantidad),
        formatearPesos(item.precioUnitario),
        formatearPesos(item.subtotal),
      ],
      COLUMNAS,
    );
  }
  pdf.linea();
  pdf.fila(
    ["Total", formatearPesos(operacion.total)],
    [{ ancho: 0.5 }, { ancho: 0.5, derecha: true }],
    true,
  );
  return { bytes: await pdf.bytes(), nombre: `comprobante-${numero}.pdf` };
}
