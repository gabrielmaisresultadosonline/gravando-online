// Rastreamento no navegador: registra eventos no servidor e dispara o Meta Pixel
// com o mesmo event_id usado pela Conversions API (deduplicação).
import { trackEvent } from "./public.functions";

type Fbq = ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...a: unknown[]) => void };
declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

export function sessionId(): string {
  try {
    let id = localStorage.getItem("gg_sid");
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem("gg_sid", id);
    }
    return id;
  } catch {
    return "sem-armazenamento";
  }
}

export const newEventId = () => crypto.randomUUID();

function cookie(name: string): string | undefined {
  const m = new RegExp(`(?:^|; )${name}=([^;]*)`).exec(document.cookie);
  return m?.[1] ? decodeURIComponent(m[1]) : undefined;
}

let pixelReady: string | null = null;

export function initPixel(pixelId: string | null): void {
  if (!pixelId || pixelReady === pixelId || typeof window === "undefined") return;
  if (!window.fbq) {
    const fbq: Fbq = (...args: unknown[]) => {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue?.push(args);
    };
    fbq.queue = [];
    fbq.loaded = true;
    fbq.version = "2.0";
    window.fbq = fbq;
    window._fbq = fbq;
    const s = document.createElement("script");
    s.async = true;
    s.src = "https://connect.facebook.net/en_US/fbevents.js";
    document.head.appendChild(s);
  }
  window.fbq?.("init", pixelId);
  pixelReady = pixelId;
}

export function pixelTrack(name: string, params: Record<string, unknown>, eventId: string): void {
  if (pixelReady && window.fbq) window.fbq("track", name, params, { eventID: eventId });
}

type Tracked = "PageView" | "VideoPlay" | "BuyClick" | "SignupStarted" | "InitiateCheckout";

export function track(name: Tracked, opts: { offer?: string; value?: number } = {}): void {
  if (typeof window === "undefined") return;
  const eventId = newEventId();
  if (name === "PageView") pixelTrack("PageView", {}, eventId);
  if (name === "InitiateCheckout") {
    pixelTrack("InitiateCheckout", opts.value !== undefined ? { value: opts.value, currency: "BRL" } : {}, eventId);
  }
  const fbp = cookie("_fbp");
  const fbc = cookie("_fbc");
  void trackEvent({
    data: {
      session: sessionId(),
      name,
      url: window.location.href.slice(0, 500),
      eventId,
      referrer: document.referrer.slice(0, 500),
      ...(opts.offer ? { offer: opts.offer } : {}),
      ...(fbp ? { fbp } : {}),
      ...(fbc ? { fbc } : {}),
    },
  }).catch(() => undefined);
}
