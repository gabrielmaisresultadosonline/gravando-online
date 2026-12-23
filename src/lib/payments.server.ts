// Integração InfinitePay — Checkout Integrado (links de pagamento + payment_check + webhook).
import { timingSafeEqual } from "node:crypto";
import { query, queryOne, tx } from "./db.server";
import { getSite, sign } from "./settings.server";
import { sendMetaEvent } from "./meta.server";

const API = "https://api.checkout.infinitepay.io";

export interface OrderRow {
  id: string;
  user_id: string;
  product_id: string;
  order_number: string;
  amount_cents: number;
  addon_cents: number;
  addon_name: string | null;
  status: string;
  checkout_url: string | null;
  invoice_slug: string | null;
  transaction_nsu: string | null;
  receipt_url: string | null;
  tracking_session: string | null;
}

export function newOrderNumber(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  let out = "";
  for (const b of bytes) out += alphabet[b % alphabet.length] ?? "X";
  return `GG-${out}`;
}

export const webhookToken = (orderNumber: string) => sign(`webhook:${orderNumber}`);

/** Cria o link de checkout. O valor vem sempre do pedido salvo no banco. */
export async function createCheckoutLink(orderNumber: string, baseUrl: string): Promise<{ url: string } | { error: string }> {
  const order = await queryOne<OrderRow & { product_name: string; name: string; email: string; phone: string | null }>(
    `SELECT o.*, p.name AS product_name, u.name, u.email, u.phone
       FROM orders o JOIN products p ON p.id = o.product_id JOIN users u ON u.id = o.user_id
      WHERE o.order_number = $1`,
    [orderNumber],
  );
  if (!order) return { error: "Pedido não encontrado." };
  if (order.status === "paid") return { error: "Este pedido já foi pago." };
  if (order.checkout_url) return { url: order.checkout_url };

  const site = await getSite();
  const digits = (order.phone ?? "").replace(/\D/g, "");
  const payload = {
    handle: site.infinitepay_handle,
    // Um único link: a oferta e, quando houver, o adicional. A soma é sempre o valor do pedido.
    items: [
      { quantity: 1, price: order.amount_cents - order.addon_cents, description: order.product_name },
      ...(order.addon_cents > 0 ? [{ quantity: 1, price: order.addon_cents, description: order.addon_name ?? "Adicional" }] : []),
    ],
    order_nsu: order.order_number,
    redirect_url: `${baseUrl}/pagamento-pendente?pedido=${order.order_number}`,
    webhook_url: `${baseUrl}/api/public/webhooks/infinitepay?t=${await webhookToken(order.order_number)}`,
    customer: {
      name: order.name,
      email: order.email,
      ...(digits ? { phone_number: `+${digits.startsWith("55") ? digits : `55${digits}`}` } : {}),
    },
  };
  try {
    const res = await fetch(`${API}/links`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
    });
    const json = (await res.json().catch(() => null)) as { url?: string } | null;
    if (!res.ok || !json?.url) {
      console.error("[infinitepay] falha ao criar link", res.status, JSON.stringify(json).slice(0, 300));
      return { error: "Não foi possível iniciar o pagamento agora. Tente novamente em instantes." };
    }
    await query("UPDATE orders SET checkout_url = $1, updated_at = now() WHERE id = $2", [json.url, order.id]);
    return { url: json.url };
  } catch (e) {
    console.error("[infinitepay] erro de rede", e instanceof Error ? e.message : e);
    return { error: "Não foi possível iniciar o pagamento agora. Tente novamente em instantes." };
  }
}

export interface PaymentCheck {
  success?: boolean;
  paid?: boolean;
  amount?: number;
  paid_amount?: number;
  installments?: number;
  capture_method?: string;
}

/** Consulta oficial do status da transação na InfinitePay. */
export async function checkPayment(orderNumber: string, transactionNsu: string, slug: string): Promise<PaymentCheck | null> {
  const site = await getSite();
  try {
    const res = await fetch(`${API}/payment_check`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        handle: site.infinitepay_handle,
        order_nsu: orderNumber,
        transaction_nsu: transactionNsu,
        slug,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    return (await res.json()) as PaymentCheck;
  } catch {
    return null;
  }
}

export interface ConfirmInput {
  orderNumber: string;
  transactionId: string;
  amountCents: number;
  method: string | null;
  slug?: string | null;
  receiptUrl?: string | null;
  provider: "infinitepay" | "manual";
}

/**
 * Marca o pedido como pago e libera o acesso. Idempotente: chamadas repetidas
 * (webhook duplicado, retorno do navegador) não geram pagamentos nem eventos em dobro.
 */
export async function confirmOrderPaid(input: ConfirmInput): Promise<"confirmed" | "already" | "not_found" | "amount_mismatch"> {
  const result = await tx(async (q) => {
    const rows = await q<OrderRow>("SELECT * FROM orders WHERE order_number = $1 FOR UPDATE", [input.orderNumber]);
    const order = rows[0];
    if (!order) return { status: "not_found" as const, order: null };
    if (order.status === "paid") return { status: "already" as const, order };
    if (input.provider === "infinitepay" && input.amountCents !== order.amount_cents) {
      return { status: "amount_mismatch" as const, order };
    }
    await q(
      `INSERT INTO payments (order_id, provider, provider_transaction_id, amount_cents, status, payment_method, paid_at)
       VALUES ($1, $2, $3, $4, 'paid', $5, now())
       ON CONFLICT (provider, provider_transaction_id) DO NOTHING`,
      [order.id, input.provider, input.transactionId, order.amount_cents, input.method],
    );
    await q(
      `UPDATE orders SET status = 'paid', paid_at = now(), updated_at = now(),
              transaction_nsu = COALESCE($2, transaction_nsu),
              invoice_slug = COALESCE($3, invoice_slug),
              receipt_url = COALESCE($4, receipt_url)
        WHERE id = $1`,
      [order.id, input.provider === "infinitepay" ? input.transactionId : null, input.slug ?? null, input.receiptUrl ?? null],
    );
    await q("UPDATE users SET status = 'active', updated_at = now() WHERE id = $1 AND status = 'pending'", [order.user_id]);
    return { status: "confirmed" as const, order };
  });

  if (result.status === "confirmed" && result.order) {
    const order = result.order;
    const eventId = `purchase-${order.order_number}`;
    const user = await queryOne<{ email: string; phone: string | null }>("SELECT email, phone FROM users WHERE id = $1", [
      order.user_id,
    ]);
    const product = await queryOne<{ slug: string; name: string }>("SELECT slug, name FROM products WHERE id = $1", [
      order.product_id,
    ]);
    await query(
      `INSERT INTO sales_events (session_id, user_id, event_name, event_id, metadata)
       VALUES ($1, $2, 'Purchase', $3, $4::jsonb)`,
      [
        order.tracking_session ?? "servidor",
        order.user_id,
        eventId,
        JSON.stringify({ order: order.order_number, value: order.amount_cents / 100, offer: product?.slug }),
      ],
    );
    await sendMetaEvent({
      event_name: "Purchase",
      event_id: eventId,
      email: user?.email,
      phone: user?.phone,
      custom_data: {
        value: order.amount_cents / 100,
        currency: "BRL",
        content_ids: [product?.slug ?? "treinamento"],
        content_name: product?.name ?? "Treinamento",
        content_type: "product",
        order_id: order.order_number,
      },
    }).catch(() => undefined);
  }
  return result.status;
}

/** Verifica na InfinitePay e confirma o pedido quando o pagamento é real. */
export async function verifyAndConfirm(orderNumber: string, transactionNsu: string, slug: string, receiptUrl?: string | null) {
  const check = await checkPayment(orderNumber, transactionNsu, slug);
  if (!check?.success || !check.paid) return "not_paid" as const;
  return confirmOrderPaid({
    orderNumber,
    transactionId: transactionNsu,
    amountCents: check.amount ?? -1,
    method: check.capture_method ?? null,
    slug,
    receiptUrl: receiptUrl ?? null,
    provider: "infinitepay",
  });
}

/** Processa a notificação da InfinitePay. Retorna o código HTTP da resposta. */
export async function handleInfinitePayWebhook(token: string, rawBody: string): Promise<number> {
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return 400;
  }
  const orderNsu = typeof body["order_nsu"] === "string" ? body["order_nsu"] : "";
  const transactionNsu = typeof body["transaction_nsu"] === "string" ? body["transaction_nsu"] : "";
  const slug = typeof body["invoice_slug"] === "string" ? body["invoice_slug"] : "";
  const receipt = typeof body["receipt_url"] === "string" ? body["receipt_url"] : null;
  if (!orderNsu || !transactionNsu || !slug || orderNsu.length > 60 || transactionNsu.length > 100) return 400;

  // Autenticidade: o endereço do webhook leva um código secreto por pedido, e o pagamento
  // é sempre conferido na consulta oficial (payment_check) antes de liberar o acesso.
  const expected = await webhookToken(orderNsu);
  if (token.length !== expected.length || !timingSafeEqual(Buffer.from(token), Buffer.from(expected))) return 401;

  const inserted = await queryOne<{ id: string }>(
    `INSERT INTO payment_webhooks (provider, external_event_id, event_type, payload)
     VALUES ('infinitepay', $1, 'payment.approved', $2::jsonb)
     ON CONFLICT (provider, external_event_id) DO NOTHING RETURNING id`,
    [transactionNsu, JSON.stringify(body)],
  );
  if (!inserted) {
    const prev = await queryOne<{ processing_status: string }>(
      "SELECT processing_status FROM payment_webhooks WHERE provider = 'infinitepay' AND external_event_id = $1",
      [transactionNsu],
    );
    if (prev?.processing_status === "processed") return 200;
  }
  let status = "error";
  let error: string | null = null;
  let code = 400;
  try {
    const result = await verifyAndConfirm(orderNsu, transactionNsu, slug, receipt);
    if (result === "confirmed" || result === "already") {
      status = "processed";
      code = 200;
    } else if (result === "not_found") {
      status = "ignored";
      error = "Pedido não encontrado";
      code = 200;
    } else {
      error = result === "amount_mismatch" ? "Valor diferente do pedido" : "Pagamento não confirmado na consulta oficial";
    }
  } catch (e) {
    error = e instanceof Error ? e.message : "erro";
  }
  await query(
    `UPDATE payment_webhooks SET processing_status = $2, error_message = $3, processed_at = now()
      WHERE provider = 'infinitepay' AND external_event_id = $1`,
    [transactionNsu, status, error],
  );
  return code;
}
