import Link from "next/link";
import { notFound } from "next/navigation";
import { AvisoWhatsapp } from "../../../components/aviso-whatsapp";
import { CobroServis } from "../../../components/cobro-servis";
import { ComprobanteAdmin } from "../../../components/comprobante-admin";
import { FichaServis } from "../../../components/ficha-servis";
import { TrabajosServis } from "../../../components/trabajos-servis";
import { aceptaWhatsapp } from "../../../lib/consentimiento";
import { formatearPesos } from "../../../lib/dinero";
import { formatearFechaYHora } from "../../../lib/fechas";
import { MEDIOS } from "../../../lib/medios";
import { obtenerPago } from "../../../lib/pagos";
import { obtenerServis } from "../../../lib/servis";
import { exigirEmpleado } from "../../../lib/sesion";
import {
  agregarItemDesdeFormulario,
  cambiarServis,
  cobrarDesdeFormulario,
  registrarConsentimiento,
} from "../actions";

export const metadata = { title: "Servis" };

export default async function PaginaServis({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const sesion = await exigirEmpleado();
  const servis = await obtenerServis((await params).id);
  if (!servis) notFound();

  const pago = servis.estado === "entregado" ? await obtenerPago(servis.id) : null;

  return (
    <main>
      <h1>Servis</h1>
      <FichaServis servis={servis} />
      {pago ? (
        <section className="confirmacion">
          <h2>Cobrado y entregado</h2>
          <p>
            <strong>{formatearPesos(pago.monto)}</strong> · {MEDIOS[pago.medio]}
          </p>
          <p>{formatearFechaYHora(pago.cobradoEl)}</p>
        </section>
      ) : null}
      {servis.estado === "terminado" ? (
        <>
          <AvisoWhatsapp
            servis={servis}
            acepta={await aceptaWhatsapp(servis.clienteId)}
            registrar={registrarConsentimiento}
          />
          <CobroServis
            servisId={servis.id}
            total={servis.total}
            accion={cobrarDesdeFormulario}
          />
        </>
      ) : null}
      {pago ? (
        <ComprobanteAdmin sesion={sesion} operacion={{ servisId: servis.id }} />
      ) : null}
      <TrabajosServis
        servis={servis}
        cambiar={cambiarServis}
        agregar={agregarItemDesdeFormulario}
      />
      <Link href="/servis">Ver servis en curso</Link>
    </main>
  );
}
