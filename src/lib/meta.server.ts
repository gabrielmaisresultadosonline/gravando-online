import { query } from "./db.server";
import { decrypt, getMeta } from "./settings.server";
import { sha256 } from "./auth.server";

export interface MetaEventInput {
  event_name: "PageView" | "InitiateCheckout" | "Purchase";
  event_id: string;
  url?: string | undefined;
  email?: string | null | undefined;
  phone?: string | null | undefined;
  ip?: string | undefined;
  user_agent?: string | undefined;
  fbp?: string | undefined;
  fbc?: string | undefined;
  custom_data?: Record<string, unknown> | undefined;
}

/** Envia o evento pela Conversions API com o mesmo event_id do Pixel (deduplicação). */
export async function sendMetaEvent(ev: MetaEventInput): Promise<{ ok: boolean; detail: string }> {
  const meta = await getMeta();
  const token = await decrypt(meta.token_enc);
  if (!meta.enabled || !meta.pixel_id || !token) return { ok: false, detail: "Integração desativada" };

  const user_data: Record<string, unknown> = {};
  if (ev.email) user_data["em"] = [sha256(ev.email.trim().toLowerCase())];
  if (ev.phone) {
    const digits = ev.phone.replace(/\D/g, "");
    if (digits) user_data["ph"] = [sha256(digits.startsWith("55") ? digits : `55${digits}`)];
  }
  if (ev.ip) user_data["client_ip_address"] = ev.ip;
  if (ev.user_agent) user_data["client_user_agent"] = ev.user_agent;
  if (ev.fbp) user_data["fbp"] = ev.fbp;
  if (ev.fbc) user_data["fbc"] = ev.fbc;

  const body: Record<string, unknown> = {
    data: [
      {
        event_name: ev.event_name,
        event_time: Math.floor(Date.now() / 1000),
        event_id: ev.event_id,
        action_source: "website",
        ...(ev.url ? { event_source_url: ev.url } : {}),
        user_data,
        ...(ev.custom_data ? { custom_data: ev.custom_data } : {}),
      },
    ],
  };
  if (meta.test_event_code) body["test_event_code"] = meta.test_event_code;

  let ok = false;
  let detail = "";
  try {
    const res = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(meta.pixel_id)}/events?access_token=${encodeURIComponent(token)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(6000),
      },
    );
    ok = res.ok;
    detail = (await res.text()).slice(0, 500);
  } catch (e) {
    detail = e instanceof Error ? e.message : "erro de rede";
  }
  await query("INSERT INTO meta_events (event_name, event_id, status, response) VALUES ($1, $2, $3, $4)", [
    ev.event_name,
    ev.event_id,
    ok ? "sent" : "error",
    detail,
  ]);
  return { ok, detail };
}
