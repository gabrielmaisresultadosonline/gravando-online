// Tipos compartilhados entre servidor e navegador.
export interface FaqItem {
  q: string;
  a: string;
}
export interface Testimonial {
  name: string;
  text: string;
}
export interface ProductPage {
  headline: string;
  subheadline: string;
  presentation: string;
  button_text: string;
  offer_description: string;
  guarantee: string;
  image_url: string;
  external_video_url: string;
  cover_url: string;
  show_controls: boolean;
  cta_delay_seconds: number;
  faq: FaqItem[];
  testimonials: Testimonial[];
}
export const PRODUCT_PAGE_DEFAULT: ProductPage = {
  headline: "",
  subheadline: "",
  presentation: "",
  button_text: "QUERO COMPRAR AGORA",
  offer_description: "",
  guarantee: "",
  image_url: "",
  external_video_url: "",
  cover_url: "",
  show_controls: true,
  cta_delay_seconds: 0,
  faq: [],
  testimonials: [],
};
export interface HomeSettings {
  hero_title: string;
  hero_subtitle: string;
  hero_button: string;
  video_title: string;
  video_id: string | null;
  external_video_url: string;
  cover_url: string;
  show_controls: boolean;
  cta_delay_seconds: number;
  show_content_below: boolean;
  content_title: string;
  content_description: string;
  cta_button: string;
  cta_offer: string;
}
export const HOME_DEFAULT: HomeSettings = {
  hero_title: "Descubra uma nova forma de participar do treinamento das inteligências artificiais.",
  hero_subtitle:
    "Conheça como atividades simples do cotidiano podem fazer parte de projetos de coleta de vídeos e dados para inteligência artificial.",
  hero_button: "EU QUERO!",
  video_title: "Ganhe dinheiro gravando suas tarefas de casa.",
  video_id: null,
  external_video_url: "",
  cover_url: "",
  show_controls: true,
  cta_delay_seconds: 0,
  show_content_below: true,
  content_title: "Aprenda a ganhar dinheiro gravando vídeos pelo celular!",
  content_description:
    "Conheça as plataformas que oferecem projetos remunerados de gravação de vídeos e coleta de dados para inteligência artificial. Aprenda como se cadastrar, realizar as tarefas e aproveitar as oportunidades disponíveis.",
  cta_button: "QUERO COMEÇAR AGORA",
  cta_offer: "oferta-29",
};
export interface PlayableVideo {
  kind: "hls" | "file" | "embed";
  url: string;
  poster: string | null;
}
/** Seleciona só uma VSL principal e preserva as demais configurações da página. */
export function selectHomeVsl(home: Partial<HomeSettings>, id: string, enabled: boolean): Partial<HomeSettings> {
  if (enabled) return { ...home, video_id: id, external_video_url: "" };
  return home.video_id === id ? { ...home, video_id: null } : home;
}
export type OrderStatus = "pending" | "paid" | "failed" | "cancelled" | "refunded" | "chargeback";
export const ORDER_STATUS_LABEL: Record<string, string> = {
  pending: "Pendente",
  paid: "Pago",
  failed: "Recusado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
  chargeback: "Chargeback",
};
export const USER_STATUS_LABEL: Record<string, string> = {
  pending: "Aguardando pagamento",
  active: "Ativo",
  suspended: "Suspenso",
};

export function formatBRL(cents: number): string {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
export function formatDate(value: Date | string | null | undefined, withTime = true): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    timeZone: "America/Sao_Paulo",
  });
}
/** Regra de senha: no mínimo 8 caracteres, com letra e número. */
export function passwordProblem(password: string): string | null {
  if (password.length < 8) return "A senha precisa ter pelo menos 8 caracteres.";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "A senha precisa ter letras e números.";
  return null;
}

/** Módulos da área do aluno que ficam sempre marcados como "Liberado após 7 dias" e não têm conteúdo. */
export const LOCKED_MODULES = ["GRUPO NO WHATSAPP", "Suporte Humano"] as const;
export const LOCKED_LABEL = "Liberado após 7 dias";
export interface CarouselClip {
  id: string;
  url: string;
  poster: string | null;
}

/** Adicional oferecido ao clicar em comprar. O valor é somado ao da oferta em um único link de pagamento. */
export interface Upsell {
  name: string;
  question: string;
  price_cents: number;
  image_url: string;
}
const UPSELL: Upsell = {
  name: "Suporte de cabeça para celular",
  question: "Deseja adicionar o suporte de cabeça no seu plano?",
  price_cents: 1990,
  image_url: "/upsell-suporte-cabeca.webp",
};
/** Ofertas em que o adicional aparece. */
const UPSELL_OFFERS = ["oferta-29"];
export function upsellFor(offerSlug: string): Upsell | null {
  return UPSELL_OFFERS.includes(offerSlug) ? UPSELL : null;
}
/** Valor do pedido: preço da oferta mais o adicional, quando a oferta tem adicional e o comprador aceitou. */
export function orderAmount(priceCents: number, offerSlug: string, wantsAddon: boolean): { total: number; addonCents: number; addonName: string | null } {
  const upsell = wantsAddon ? upsellFor(offerSlug) : null;
  return { total: priceCents + (upsell?.price_cents ?? 0), addonCents: upsell?.price_cents ?? 0, addonName: upsell?.name ?? null };
}
