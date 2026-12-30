import { pdfCaja } from "../../../lib/cierres-pdf";
import { esDiaRegistrable } from "../../../lib/dias";
import { respuestaPdf } from "../../../lib/pdf";
import { exigirAdmin } from "../../../lib/sesion";

export async function GET(request: Request): Promise<Response> {
  await exigirAdmin();
  const dia = new URL(request.url).searchParams.get("dia");
  if (!esDiaRegistrable(dia)) return new Response("Ese día no es válido.", { status: 400 });
  const pdf = await pdfCaja(dia);
  if (!pdf) return new Response("Ese día todavía no se cerró.", { status: 404 });
  return respuestaPdf(pdf.bytes, pdf.nombre);
}
