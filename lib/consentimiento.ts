import { supabase } from "./supabase";

export async function aceptaWhatsapp(clienteId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("clientes")
    .select("consentimiento_whatsapp_at")
    .eq("id", clienteId)
    .single();
  if (error) throw new Error(error.message);
  return data.consentimiento_whatsapp_at !== null;
}

// Si ya estaba registrado, queda la primera fecha.
export async function registrarConsentimientoWhatsapp(clienteId: string): Promise<void> {
  const { error } = await supabase
    .from("clientes")
    .update({ consentimiento_whatsapp_at: new Date().toISOString() })
    .eq("id", clienteId)
    .is("consentimiento_whatsapp_at", null);
  if (error) throw new Error(error.message);
}
