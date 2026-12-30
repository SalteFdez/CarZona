import { pdfComprobanteX } from "../../../../lib/comprobantes";
import { respuestaPdf } from "../../../../lib/pdf";
import { exigirAdmin } from "../../../../lib/sesion";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
): Promise<Response> {
  await exigirAdmin();
  const pdf = await pdfComprobanteX((await params).id);
  if (!pdf) return new Response("No encontramos ese comprobante.", { status: 404 });
  return respuestaPdf(pdf.bytes, pdf.nombre);
}
