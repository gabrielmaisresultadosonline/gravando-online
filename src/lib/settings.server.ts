import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { query, queryOne } from "./db.server";

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const row = await queryOne<{ value: T }>("SELECT value FROM settings WHERE key = $1", [key]);
  return row ? row.value : fallback;
}

export async function setSetting(key: string, value: unknown): Promise<void> {
  await query(
    `INSERT INTO settings (key, value) VALUES ($1, $2::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`,
    [key, JSON.stringify(value)],
  );
}

/** Segredo do servidor. Na VPS vem do .env; na prévia é gerado e guardado no banco local. */
export async function getSecret(): Promise<string> {
  const env = process.env["SESSION_SECRET"];
  if (env && env.length >= 32) return env;
  if (process.env["NODE_ENV"] === "production") throw new Error("SESSION_SECRET não configurado");
  const saved = await getSetting<string | null>("dev_secret", null);
  if (saved) return saved;
  const created = randomBytes(32).toString("hex");
  await setSetting("dev_secret", created);
  return created;
}

export async function sign(value: string): Promise<string> {
  return createHmac("sha256", await getSecret()).update(value).digest("hex").slice(0, 40);
}

export async function encrypt(plain: string): Promise<string> {
  if (!plain) return "";
  const key = createHash("sha256").update(await getSecret()).digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), enc.toString("base64")].join(".");
}

export async function decrypt(payload: string): Promise<string> {
  if (!payload) return "";
  try {
    const [iv, tag, enc] = payload.split(".");
    if (!iv || !tag || !enc) return "";
    const key = createHash("sha256").update(await getSecret()).digest();
    const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
    decipher.setAuthTag(Buffer.from(tag, "base64"));
    return Buffer.concat([decipher.update(Buffer.from(enc, "base64")), decipher.final()]).toString("utf8");
  } catch {
    return "";
  }
}

export interface SiteSettings {
  contact_email: string;
  contact_whatsapp: string;
  infinitepay_handle: string;
  max_upload_mb: number;
  company_name: string;
}
export const SITE_DEFAULT: SiteSettings = {
  contact_email: "",
  contact_whatsapp: "",
  infinitepay_handle: "paguemro",
  max_upload_mb: 4096,
  company_name: "GRAVE & GANHE",
};
export async function getSite(): Promise<SiteSettings> {
  return { ...SITE_DEFAULT, ...(await getSetting<Partial<SiteSettings>>("site", {})) };
}

export interface MetaSettings {
  enabled: boolean;
  pixel_id: string;
  token_enc: string;
  test_event_code: string;
  environment: string;
}
export const META_DEFAULT: MetaSettings = {
  enabled: false,
  pixel_id: "",
  token_enc: "",
  test_event_code: "",
  environment: "producao",
};
export async function getMeta(): Promise<MetaSettings> {
  return { ...META_DEFAULT, ...(await getSetting<Partial<MetaSettings>>("meta", {})) };
}
