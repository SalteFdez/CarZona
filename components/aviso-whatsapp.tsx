import { enlaceWhatsapp, mensajeListo } from "../lib/whatsapp";
import type { ResumenServis } from "../lib/servis";

// El empleado abre el chat con el mensaje escrito y lo manda a mano.
export function AvisoWhatsapp({
  servis,
  acepta,
  registrar,
}: {
  servis: ResumenServis;
  acepta: boolean;
  registrar: (formData: FormData) => Promise<void>;
}) {
  if (!acepta) {
    return (
      <form action={registrar} className="aviso">
        <h2>Avisar por WhatsApp</h2>
        <p>
          Falta el consentimiento de {servis.clienteNombre} para recibir avisos por
          WhatsApp. Pedíselo antes de escribirle.
        </p>
        <input type="hidden" name="servis_id" value={servis.id} />
        <button type="submit" className="secundario">
          El cliente dio su consentimiento
        </button>
      </form>
    );
  }
  const mensaje = mensajeListo(servis);
  const enlace = enlaceWhatsapp(servis.clienteTelefono, mensaje);
  return (
    <section className="tarjeta aviso">
      <h2>Avisar por WhatsApp</h2>
      {enlace ? (
        <>
          <p>{mensaje}</p>
          <a className="boton" href={enlace} target="_blank" rel="noopener noreferrer">
            Abrir WhatsApp
          </a>
        </>
      ) : (
        <p className="error">
          No podemos abrir WhatsApp: revisá el teléfono {servis.clienteTelefono}. Tiene que
          tener código de área y número.
        </p>
      )}
    </section>
  );
}
