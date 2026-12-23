import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  appUrl,
  audit,
  createSession,
  currentUser,
  hashPassword,
  isProduction,
  randomToken,
  requireAdmin,
  sha256,
} from "./auth.server";
import { query, queryOne } from "./db.server";
import { sendMail } from "./mailer.server";
import { sendMetaEvent } from "./meta.server";
import { confirmOrderPaid, verifyAndConfirm } from "./payments.server";
import { encrypt, getMeta, getSetting, getSite, setSetting } from "./settings.server";
import { HOME_DEFAULT, PRODUCT_PAGE_DEFAULT, passwordProblem, selectHomeVsl, type FaqItem, type HomeSettings, type ProductPage } from "./types";
import { beginUpload, enqueue, finishUpload, removeVideoFiles } from "./videos.server";

const PAGE = 25;
const uuid = z.string().uuid();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const rangeSchema = z.object({ from: day, to: day });
const TZ = "America/Sao_Paulo";
const inRange = (col: string) =>
  `${col} >= ($1::date)::timestamp AT TIME ZONE '${TZ}' AND ${col} < ($2::date + 1)::timestamp AT TIME ZONE '${TZ}'`;
const nullable = (s: string | null | undefined) => (s && s.trim() ? s.trim() : null);

/* ---------- acesso ---------- */

export const getAdminState = createServerFn({ method: "GET" }).handler(async () => {
  const user = await currentUser();
  const isAdmin = !!user && user.role === "admin" && user.status === "active";
  let canSetup = false;
  if (!isAdmin && !isProduction()) {
    canSetup = !(await queryOne("SELECT 1 FROM users WHERE role = 'admin'"));
  }
  return {
    admin: isAdmin && user ? { name: user.name, email: user.email, mustChange: user.must_change_password } : null,
    canSetup,
  };
});

/** Só existe fora de produção e enquanto não houver administrador (uso na prévia). Na VPS o instalador cria o administrador. */
export const setupFirstAdmin = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(8).max(100) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    if (isProduction() || (await queryOne("SELECT 1 FROM users WHERE role = 'admin'"))) return { ok: false, error: "Não permitido." };
    const problem = passwordProblem(data.password);
    if (problem) return { ok: false, error: problem };
    const row = await queryOne<{ id: string }>(
      `INSERT INTO users (name, email, password_hash, role, status) VALUES ('Administrador', $1, $2, 'admin', 'active') RETURNING id`,
      [data.email, await hashPassword(data.password)],
    );
    if (!row) return { ok: false, error: "Não foi possível criar." };
    await createSession({ id: row.id, role: "admin" });
    return { ok: true };
  });

/* ---------- dashboard e relatórios ---------- */

export const getDashboard = createServerFn({ method: "GET" })
  .inputValidator((d) => rangeSchema.parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const p = [data.from, data.to];
    const events = await queryOne<{ visitors: number; pageviews: number; buy_clicks: number; signup_started: number; signup_completed: number; checkouts: number }>(
      `SELECT (count(DISTINCT session_id) FILTER (WHERE event_name = 'PageView'))::int AS visitors,
              (count(*) FILTER (WHERE event_name = 'PageView'))::int AS pageviews,
              (count(*) FILTER (WHERE event_name = 'BuyClick'))::int AS buy_clicks,
              (count(*) FILTER (WHERE event_name = 'SignupStarted'))::int AS signup_started,
              (count(*) FILTER (WHERE event_name = 'SignupCompleted'))::int AS signup_completed,
              (count(*) FILTER (WHERE event_name = 'InitiateCheckout'))::int AS checkouts
         FROM sales_events WHERE ${inRange("created_at")}`,
      p,
    );
    const orders = await queryOne<{ paid: number; pending: number; cancelled: number; revenue: number }>(
      `SELECT (count(*) FILTER (WHERE status = 'paid'))::int AS paid,
              (count(*) FILTER (WHERE status = 'pending'))::int AS pending,
              (count(*) FILTER (WHERE status IN ('failed','cancelled','refunded','chargeback')))::int AS cancelled,
              COALESCE(sum(amount_cents) FILTER (WHERE status = 'paid'), 0)::int AS revenue
         FROM orders WHERE ${inRange("COALESCE(paid_at, created_at)")}`,
      p,
    );
    const byOffer = await query<{ slug: string; name: string; orders: number; paid: number; revenue: number }>(
      `SELECT pr.slug, pr.name, count(o.id)::int AS orders,
              (count(o.id) FILTER (WHERE o.status = 'paid'))::int AS paid,
              COALESCE(sum(o.amount_cents) FILTER (WHERE o.status = 'paid'), 0)::int AS revenue
         FROM products pr LEFT JOIN orders o ON o.product_id = pr.id AND ${inRange("COALESCE(o.paid_at, o.created_at)")}
        GROUP BY pr.slug, pr.name, pr.price_cents ORDER BY pr.price_cents`,
      p,
    );
    const series = await query<{ day: string; visitors: number; sales: number; revenue: number }>(
      `SELECT to_char(d, 'DD/MM') AS day,
              (SELECT count(DISTINCT e.session_id)::int FROM sales_events e
                WHERE e.event_name = 'PageView' AND (e.created_at AT TIME ZONE '${TZ}')::date = d::date) AS visitors,
              (SELECT count(*)::int FROM orders o WHERE o.status = 'paid' AND (o.paid_at AT TIME ZONE '${TZ}')::date = d::date) AS sales,
              (SELECT COALESCE(sum(o.amount_cents), 0)::int FROM orders o
                WHERE o.status = 'paid' AND (o.paid_at AT TIME ZONE '${TZ}')::date = d::date) AS revenue
         FROM generate_series($1::date, LEAST($2::date, $1::date + 366), interval '1 day') d ORDER BY d`,
      p,
    );
    const students = await queryOne<{ n: number }>("SELECT count(*)::int AS n FROM users WHERE role = 'student' AND status = 'active'");
    const latest = await query<{ order_number: string; name: string; product_name: string; amount_cents: number; paid_at: Date }>(
      `SELECT o.order_number, u.name, pr.name || CASE WHEN o.addon_cents > 0 THEN ' + ' || COALESCE(o.addon_name, 'Adicional') ELSE '' END AS product_name, o.amount_cents, o.paid_at
         FROM orders o JOIN users u ON u.id = o.user_id JOIN products pr ON pr.id = o.product_id
        WHERE o.status = 'paid' ORDER BY o.paid_at DESC LIMIT 6`,
    );
    const visitors = events?.visitors ?? 0;
    const paid = orders?.paid ?? 0;
    return {
      visitors,
      pageviews: events?.pageviews ?? 0,
      buyClicks: events?.buy_clicks ?? 0,
      signupStarted: events?.signup_started ?? 0,
      signupCompleted: events?.signup_completed ?? 0,
      checkouts: events?.checkouts ?? 0,
      paid,
      pending: orders?.pending ?? 0,
      cancelled: orders?.cancelled ?? 0,
      revenue: orders?.revenue ?? 0,
      conversion: visitors > 0 ? (paid / visitors) * 100 : 0,
      activeStudents: students?.n ?? 0,
      byOffer,
      series,
      latest,
    };
  });

export const exportOrders = createServerFn({ method: "GET" })
  .inputValidator((d) => rangeSchema.parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    return query<{ order_number: string; name: string; email: string; phone: string | null; product_name: string; amount_cents: number; status: string; created_at: Date; paid_at: Date | null; transaction_nsu: string | null }>(
      `SELECT o.order_number, u.name, u.email, u.phone, pr.name || CASE WHEN o.addon_cents > 0 THEN ' + ' || COALESCE(o.addon_name, 'Adicional') ELSE '' END AS product_name, o.amount_cents, o.status, o.created_at, o.paid_at, o.transaction_nsu
         FROM orders o JOIN users u ON u.id = o.user_id JOIN products pr ON pr.id = o.product_id
        WHERE ${inRange("o.created_at")} ORDER BY o.created_at DESC LIMIT 5000`,
      [data.from, data.to],
    );
  });

/* ---------- alunos ---------- */

export const listStudents = createServerFn({ method: "GET" })
  .inputValidator((d) =>
    z.object({ filter: z.enum(["all", "active", "pending", "suspended"]), search: z.string().max(100), page: z.number().int().min(1) }).parse(d),
  )
  .handler(async ({ data }) => {
    await requireAdmin();
    const where = `u.role = 'student' AND ($1 = 'all' OR u.status = $1) AND ($2 = '' OR u.name ILIKE $3 OR u.email ILIKE $3 OR u.phone ILIKE $3)`;
    const params = [data.filter, data.search.trim(), `%${data.search.trim()}%`];
    const total = await queryOne<{ n: number }>(`SELECT count(*)::int AS n FROM users u WHERE ${where}`, params);
    const rows = await query<{ id: string; name: string; email: string; phone: string | null; status: string; created_at: Date; last_login_at: Date | null; product_name: string | null; amount_cents: number | null; order_status: string | null }>(
      `SELECT u.id, u.name, u.email, u.phone, u.status, u.created_at, u.last_login_at, o.product_name, o.amount_cents, o.order_status
         FROM users u LEFT JOIN LATERAL (
           SELECT pr.name || CASE WHEN o.addon_cents > 0 THEN ' + ' || COALESCE(o.addon_name, 'Adicional') ELSE '' END AS product_name, o.amount_cents, o.status AS order_status FROM orders o JOIN products pr ON pr.id = o.product_id
            WHERE o.user_id = u.id ORDER BY (o.status = 'paid') DESC, o.created_at DESC LIMIT 1) o ON true
        WHERE ${where} ORDER BY u.created_at DESC LIMIT ${PAGE} OFFSET $4`,
      [...params, (data.page - 1) * PAGE],
    );
    return { rows, total: total?.n ?? 0, pageSize: PAGE };
  });

export const getStudent = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const user = await queryOne<{ id: string; name: string; email: string; phone: string | null; status: string; created_at: Date; last_login_at: Date | null }>(
      "SELECT id, name, email, phone, status, created_at, last_login_at FROM users WHERE id = $1 AND role = 'student'",
      [data.id],
    );
    if (!user) return null;
    const orders = await query<{ id: string; order_number: string; product_name: string; amount_cents: number; status: string; created_at: Date; paid_at: Date | null; transaction_nsu: string | null; payment_method: string | null }>(
      `SELECT o.id, o.order_number, pr.name || CASE WHEN o.addon_cents > 0 THEN ' + ' || COALESCE(o.addon_name, 'Adicional') ELSE '' END AS product_name, o.amount_cents, o.status, o.created_at, o.paid_at, o.transaction_nsu,
              (SELECT payment_method FROM payments pm WHERE pm.order_id = o.id ORDER BY created_at DESC LIMIT 1) AS payment_method
         FROM orders o JOIN products pr ON pr.id = o.product_id WHERE o.user_id = $1 ORDER BY o.created_at DESC`,
      [data.id],
    );
    const progress = await queryOne<{ done: number; total: number }>(
      `SELECT (SELECT count(*)::int FROM lesson_progress WHERE user_id = $1 AND completed) AS done,
              (SELECT count(*)::int FROM lessons WHERE active) AS total`,
      [data.id],
    );
    return { user, orders, progress: progress ?? { done: 0, total: 0 } };
  });

export const updateStudent = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ id: uuid, name: z.string().trim().min(3).max(120), email: z.string().trim().toLowerCase().email(), phone: z.string().max(20) }).parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const admin = await requireAdmin();
    const dup = await queryOne("SELECT 1 FROM users WHERE email = $1 AND id <> $2", [data.email, data.id]);
    if (dup) return { ok: false, error: "Já existe outro cadastro com este e-mail." };
    await query("UPDATE users SET name = $2, email = $3, phone = $4, updated_at = now() WHERE id = $1 AND role = 'student'", [
      data.id,
      data.name,
      data.email,
      data.phone.replace(/\D/g, ""),
    ]);
    await audit(admin.id, "aluno.editar", "user", data.id, { email: data.email });
    return { ok: true };
  });

export const setStudentStatus = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid, status: z.enum(["active", "suspended", "pending"]), reason: z.string().trim().min(3).max(300) }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    await query("UPDATE users SET status = $2, updated_at = now() WHERE id = $1 AND role = 'student'", [data.id, data.status]);
    if (data.status !== "active") await query("DELETE FROM sessions WHERE user_id = $1", [data.id]);
    await audit(admin.id, `aluno.acesso.${data.status}`, "user", data.id, { motivo: data.reason });
    return { ok: true };
  });

export const createResetLink = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const user = await queryOne<{ email: string; name: string }>("SELECT email, name FROM users WHERE id = $1", [data.id]);
    if (!user) return { link: null, emailed: false };
    const token = randomToken();
    await query("INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '24 hours')", [
      data.id,
      sha256(token),
    ]);
    const link = `${appUrl()}/redefinir-senha?token=${token}`;
    const emailed = await sendMail(
      user.email,
      "Recuperação de senha — GRAVE & GANHE",
      `Olá, ${user.name}!\n\nPara criar uma nova senha, acesse (válido por 24 horas):\n\n${link}`,
    );
    await audit(admin.id, "aluno.recuperacao_senha", "user", data.id, { emailed });
    return { link, emailed };
  });

/* ---------- pedidos e pagamentos ---------- */

export const listOrders = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ status: z.string().max(20), search: z.string().max(100), page: z.number().int().min(1) }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const where = `($1 = 'all' OR o.status = $1) AND ($2 = '' OR o.order_number ILIKE $3 OR u.name ILIKE $3 OR u.email ILIKE $3 OR o.transaction_nsu ILIKE $3)`;
    const params = [data.status, data.search.trim(), `%${data.search.trim()}%`];
    const total = await queryOne<{ n: number }>(`SELECT count(*)::int AS n FROM orders o JOIN users u ON u.id = o.user_id WHERE ${where}`, params);
    const rows = await query<{ id: string; order_number: string; name: string; email: string; product_name: string; amount_cents: number; status: string; created_at: Date; paid_at: Date | null; transaction_nsu: string | null }>(
      `SELECT o.id, o.order_number, u.name, u.email, pr.name || CASE WHEN o.addon_cents > 0 THEN ' + ' || COALESCE(o.addon_name, 'Adicional') ELSE '' END AS product_name, o.amount_cents, o.status, o.created_at, o.paid_at, o.transaction_nsu
         FROM orders o JOIN users u ON u.id = o.user_id JOIN products pr ON pr.id = o.product_id
        WHERE ${where} ORDER BY o.created_at DESC LIMIT ${PAGE} OFFSET $4`,
      [...params, (data.page - 1) * PAGE],
    );
    return { rows, total: total?.n ?? 0, pageSize: PAGE };
  });

export const getOrder = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const order = await queryOne<{ id: string; order_number: string; user_id: string; name: string; email: string; product_name: string; amount_cents: number; status: string; created_at: Date; paid_at: Date | null; transaction_nsu: string | null; invoice_slug: string | null; receipt_url: string | null; checkout_url: string | null }>(
      `SELECT o.id, o.order_number, o.user_id, u.name, u.email, pr.name || CASE WHEN o.addon_cents > 0 THEN ' + ' || COALESCE(o.addon_name, 'Adicional') ELSE '' END AS product_name, o.amount_cents, o.status, o.created_at, o.paid_at,
              o.transaction_nsu, o.invoice_slug, o.receipt_url, o.checkout_url
         FROM orders o JOIN users u ON u.id = o.user_id JOIN products pr ON pr.id = o.product_id WHERE o.id = $1`,
      [data.id],
    );
    if (!order) return null;
    const payments = await query<{ id: string; provider: string; provider_transaction_id: string; amount_cents: number; status: string; payment_method: string | null; paid_at: Date | null }>(
      "SELECT id, provider, provider_transaction_id, amount_cents, status, payment_method, paid_at FROM payments WHERE order_id = $1 ORDER BY created_at",
      [data.id],
    );
    const history = await query<{ ts: Date; text: string }>(
      `SELECT received_at AS ts, 'Notificação da InfinitePay: ' || processing_status AS text FROM payment_webhooks WHERE payload->>'order_nsu' = $1
       UNION ALL
       SELECT a.created_at AS ts, 'Ação do administrador: ' || a.action || COALESCE(' — ' || (a.details->>'motivo'), '') AS text
         FROM admin_audit_logs a WHERE a.target_type = 'order' AND a.target_id = $2
       ORDER BY ts`,
      [order.order_number, order.id],
    );
    return { order, payments, history };
  });

export const setOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ id: uuid, status: z.enum(["paid", "cancelled", "refunded", "chargeback", "failed"]), reason: z.string().trim().min(3).max(300) }).parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const admin = await requireAdmin();
    const order = await queryOne<{ id: string; order_number: string; user_id: string; status: string }>(
      "SELECT id, order_number, user_id, status FROM orders WHERE id = $1",
      [data.id],
    );
    if (!order) return { ok: false, error: "Pedido não encontrado." };
    if (data.status === "paid") {
      await confirmOrderPaid({
        orderNumber: order.order_number,
        transactionId: `manual-${order.order_number}`,
        amountCents: 0,
        method: "manual",
        provider: "manual",
      });
    } else {
      await query("UPDATE orders SET status = $2, updated_at = now() WHERE id = $1", [order.id, data.status]);
      await query("UPDATE payments SET status = $2 WHERE order_id = $1", [order.id, data.status]);
      // Sem nenhum outro pedido pago, o aluno perde o acesso.
      if (order.status === "paid") {
        await query(
          `UPDATE users SET status = 'pending', updated_at = now() WHERE id = $1 AND status = 'active'
            AND NOT EXISTS (SELECT 1 FROM orders WHERE user_id = $1 AND status = 'paid')`,
          [order.user_id],
        );
      }
    }
    await audit(admin.id, `pedido.status.${data.status}`, "order", order.id, { motivo: data.reason, anterior: order.status });
    return { ok: true };
  });

export const recheckOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }): Promise<{ message: string }> => {
    await requireAdmin();
    const o = await queryOne<{ order_number: string; transaction_nsu: string | null; invoice_slug: string | null; status: string }>(
      "SELECT order_number, transaction_nsu, invoice_slug, status FROM orders WHERE id = $1",
      [data.id],
    );
    if (!o) return { message: "Pedido não encontrado." };
    if (o.status === "paid") return { message: "Este pedido já está pago." };
    if (!o.transaction_nsu || !o.invoice_slug) return { message: "A InfinitePay ainda não informou uma transação para este pedido." };
    const r = await verifyAndConfirm(o.order_number, o.transaction_nsu, o.invoice_slug);
    return { message: r === "confirmed" || r === "already" ? "Pagamento confirmado e acesso liberado." : "A InfinitePay ainda não confirma o pagamento." };
  });

export const listPayments = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ page: z.number().int().min(1) }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const total = await queryOne<{ n: number }>("SELECT count(*)::int AS n FROM payments");
    const rows = await query<{ id: string; order_number: string; name: string; provider: string; provider_transaction_id: string; amount_cents: number; status: string; payment_method: string | null; paid_at: Date | null }>(
      `SELECT pm.id, o.order_number, u.name, pm.provider, pm.provider_transaction_id, pm.amount_cents, pm.status, pm.payment_method, pm.paid_at
         FROM payments pm JOIN orders o ON o.id = pm.order_id JOIN users u ON u.id = o.user_id
        ORDER BY pm.created_at DESC LIMIT ${PAGE} OFFSET $1`,
      [(data.page - 1) * PAGE],
    );
    return { rows, total: total?.n ?? 0, pageSize: PAGE };
  });

/* ---------- ofertas, páginas e configurações ---------- */

const faqSchema = z.array(z.object({ q: z.string().trim().min(1).max(300), a: z.string().trim().min(1).max(2000) })).max(30);
const pageSchema = z.object({
  headline: z.string().max(300),
  subheadline: z.string().max(500),
  presentation: z.string().max(4000),
  button_text: z.string().trim().min(1).max(80),
  offer_description: z.string().max(2000),
  guarantee: z.string().max(1000),
  image_url: z.string().max(500),
  external_video_url: z.string().max(500),
  cover_url: z.string().max(500),
  show_controls: z.boolean(),
  cta_delay_seconds: z.number().int().min(0).max(7200),
  faq: faqSchema,
  testimonials: z.array(z.object({ name: z.string().trim().min(1).max(100), text: z.string().trim().min(1).max(1000) })).max(20),
});

export const listProducts = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const rows = await query<{ id: string; slug: string; name: string; description: string; price_cents: number; active: boolean; video_id: string | null; page: Partial<ProductPage> }>(
    "SELECT id, slug, name, description, price_cents, active, video_id, page FROM products ORDER BY price_cents",
  );
  return rows.map((r) => ({ ...r, page: { ...PRODUCT_PAGE_DEFAULT, ...r.page } }));
});

export const saveProduct = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        id: uuid,
        name: z.string().trim().min(3).max(200),
        description: z.string().max(1000),
        price_cents: z.number().int().min(100).max(10000000),
        active: z.boolean(),
        video_id: uuid.nullable(),
        page: pageSchema,
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const admin = await requireAdmin();
    if (data.video_id) {
      const v = await queryOne<{ status: string }>("SELECT status FROM videos WHERE id = $1", [data.video_id]);
      if (v?.status !== "ready") return { ok: false, error: "Este vídeo ainda não terminou de ser processado." };
    }
    const before = await queryOne<{ price_cents: number; active: boolean }>("SELECT price_cents, active FROM products WHERE id = $1", [data.id]);
    await query(
      `UPDATE products SET name = $2, description = $3, price_cents = $4, active = $5, video_id = $6, page = $7::jsonb, updated_at = now() WHERE id = $1`,
      [data.id, data.name, data.description, data.price_cents, data.active, data.video_id, JSON.stringify(data.page)],
    );
    await audit(admin.id, "oferta.salvar", "product", data.id, { preco_anterior: before?.price_cents, preco: data.price_cents, ativa: data.active });
    return { ok: true };
  });

const homeSchema = z.object({
  hero_title: z.string().trim().min(1).max(300),
  hero_subtitle: z.string().max(500),
  hero_button: z.string().trim().min(1).max(60),
  video_title: z.string().max(200),
  video_id: uuid.nullable(),
  external_video_url: z.string().max(500),
  cover_url: z.string().max(500),
  show_controls: z.boolean(),
  cta_delay_seconds: z.number().int().min(0).max(7200),
  show_content_below: z.boolean(),
  content_title: z.string().max(300),
  content_description: z.string().max(2000),
  cta_button: z.string().trim().min(1).max(80),
  cta_offer: z.string().max(60),
});
const siteSchema = z.object({
  contact_email: z.string().max(200),
  contact_whatsapp: z.string().max(30),
  infinitepay_handle: z.string().trim().min(1).max(80).regex(/^[^$\s]+$/),
  max_upload_mb: z.number().int().min(10).max(20000),
  company_name: z.string().trim().min(1).max(100),
});

export const getSiteSettings = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const home: HomeSettings = { ...HOME_DEFAULT, ...(await getSetting<Partial<HomeSettings>>("home", {})) };
  const videos = await query<{ id: string; title: string }>("SELECT id, title FROM videos WHERE status = 'ready' ORDER BY created_at DESC");
  return { home, site: await getSite(), faq: await getSetting<FaqItem[]>("faq", []), videos };
});

export const saveSiteSetting = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .discriminatedUnion("key", [
        z.object({ key: z.literal("home"), value: homeSchema }),
        z.object({ key: z.literal("site"), value: siteSchema }),
        z.object({ key: z.literal("faq"), value: faqSchema }),
      ])
      .parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const admin = await requireAdmin();
    if (data.key === "home" && data.value.video_id) {
      const v = await queryOne<{ status: string }>("SELECT status FROM videos WHERE id = $1", [data.value.video_id]);
      if (v?.status !== "ready") return { ok: false, error: "Este vídeo ainda não terminou de ser processado." };
    }
    await setSetting(data.key, data.value);
    await audit(admin.id, `configuracao.${data.key}`, "setting", data.key);
    return { ok: true };
  });

/* ---------- conteúdos ---------- */

export const getContent = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const modules = await query<{ id: string; title: string; description: string; position: number; active: boolean }>(
    "SELECT id, title, description, position, active FROM modules ORDER BY position, title",
  );
  const lessons = await query<{ id: string; module_id: string; title: string; content: string; video_url: string | null; video_id: string | null; attachment_url: string | null; position: number; active: boolean }>(
    "SELECT id, module_id, title, content, video_url, video_id, attachment_url, position, active FROM lessons ORDER BY position, title",
  );
  const videos = await query<{ id: string; title: string }>("SELECT id, title FROM videos WHERE status = 'ready' ORDER BY created_at DESC");
  return { modules: modules.map((m) => ({ ...m, lessons: lessons.filter((l) => l.module_id === m.id) })), videos };
});

export const saveModule = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ id: uuid.nullable(), title: z.string().trim().min(2).max(200), description: z.string().max(1000), position: z.number().int().min(0).max(999), active: z.boolean() }).parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    if (data.id) {
      await query("UPDATE modules SET title = $2, description = $3, position = $4, active = $5 WHERE id = $1", [data.id, data.title, data.description, data.position, data.active]);
    } else {
      let course = await queryOne<{ id: string }>("SELECT id FROM courses ORDER BY title LIMIT 1");
      if (!course) course = await queryOne<{ id: string }>("INSERT INTO courses (title) VALUES ('Treinamento GRAVE & GANHE') RETURNING id");
      await query("INSERT INTO modules (course_id, title, description, position, active) VALUES ($1, $2, $3, $4, $5)", [course?.id, data.title, data.description, data.position, data.active]);
    }
    await audit(admin.id, "conteudo.modulo.salvar", "module", data.id, { titulo: data.title });
    return { ok: true };
  });

export const deleteModule = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    await query("DELETE FROM modules WHERE id = $1", [data.id]);
    await audit(admin.id, "conteudo.modulo.excluir", "module", data.id);
    return { ok: true };
  });

export const saveLesson = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        id: uuid.nullable(),
        module_id: uuid,
        title: z.string().trim().min(2).max(200),
        content: z.string().max(60000),
        video_url: z.string().max(500),
        video_id: uuid.nullable(),
        attachment_url: z.string().max(500),
        position: z.number().int().min(0).max(999),
        active: z.boolean(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const values = [data.module_id, data.title, data.content, nullable(data.video_url), data.video_id, nullable(data.attachment_url), data.position, data.active];
    if (data.id) {
      await query(
        "UPDATE lessons SET module_id = $2, title = $3, content = $4, video_url = $5, video_id = $6, attachment_url = $7, position = $8, active = $9 WHERE id = $1",
        [data.id, ...values],
      );
    } else {
      await query(
        "INSERT INTO lessons (module_id, title, content, video_url, video_id, attachment_url, position, active) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)",
        values,
      );
    }
    await audit(admin.id, "conteudo.aula.salvar", "lesson", data.id, { titulo: data.title });
    return { ok: true };
  });

export const deleteLesson = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    await query("DELETE FROM lessons WHERE id = $1", [data.id]);
    await audit(admin.id, "conteudo.aula.excluir", "lesson", data.id);
    return { ok: true };
  });

/* ---------- plataformas ---------- */

const platformSchema = z.object({
  id: uuid.nullable(),
  name: z.string().trim().min(2).max(200),
  description: z.string().max(2000),
  logo_url: z.string().max(500),
  official_url: z.string().trim().max(500).regex(/^https:\/\/\S+$/, "Use o link oficial começando com https://"),
  countries: z.string().max(500),
  task_type: z.string().max(500),
  signup_steps: z.string().max(3000),
  requirements: z.string().max(3000),
  how_to_find: z.string().max(3000),
  payment_information: z.string().max(3000),
  notes: z.string().max(3000),
  active: z.boolean(),
  position: z.number().int().min(0).max(999),
});

export const listPlatformsAdmin = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  return query<{ id: string; name: string; description: string; logo_url: string | null; official_url: string; countries: string; task_type: string; signup_steps: string; requirements: string; how_to_find: string; payment_information: string; notes: string; active: boolean; position: number }>(
    "SELECT * FROM platforms ORDER BY position, name",
  );
});

export const savePlatform = createServerFn({ method: "POST" })
  .inputValidator((d) => platformSchema.parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const v = [data.name, data.description, nullable(data.logo_url), data.official_url, data.countries, data.task_type, data.signup_steps, data.requirements, data.how_to_find, data.payment_information, data.notes, data.active, data.position];
    if (data.id) {
      await query(
        `UPDATE platforms SET name = $2, description = $3, logo_url = $4, official_url = $5, countries = $6, task_type = $7, signup_steps = $8,
                requirements = $9, how_to_find = $10, payment_information = $11, notes = $12, active = $13, position = $14 WHERE id = $1`,
        [data.id, ...v],
      );
    } else {
      await query(
        `INSERT INTO platforms (name, description, logo_url, official_url, countries, task_type, signup_steps, requirements, how_to_find, payment_information, notes, active, position)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        v,
      );
    }
    await audit(admin.id, "plataforma.salvar", "platform", data.id, { nome: data.name });
    return { ok: true };
  });

export const deletePlatform = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    await query("DELETE FROM platforms WHERE id = $1", [data.id]);
    await audit(admin.id, "plataforma.excluir", "platform", data.id);
    return { ok: true };
  });

/* ---------- vídeos ---------- */

export const listVideos = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const rows = await query<{ id: string; title: string; original_filename: string; original_size_bytes: number; duration_seconds: number | null; visibility: string; in_carousel: boolean; status: string; processing_progress: number; available_resolutions: string[]; thumbnail_path: string | null; error_message: string | null; created_at: Date }>(
    `SELECT id, title, original_filename, original_size_bytes::float8 AS original_size_bytes, duration_seconds::float8 AS duration_seconds, visibility, in_carousel,
            status, processing_progress, available_resolutions, thumbnail_path, error_message, created_at FROM videos ORDER BY created_at DESC`,
  );
  const usage = await query<{ video_id: string; label: string }>(
    `SELECT video_id, 'Página ' || slug AS label FROM products WHERE video_id IS NOT NULL
     UNION ALL SELECT video_id, 'Aula: ' || title FROM lessons WHERE video_id IS NOT NULL`,
  );
  const home = await getSetting<Partial<HomeSettings>>("home", {});
  return {
    maxUploadMb: (await getSite()).max_upload_mb,
    videos: rows.map((r) => ({
      ...r,
      homeVslActive: home.video_id === r.id,
      usedIn: [...(home.video_id === r.id ? ["Página inicial"] : []), ...usage.filter((u) => u.video_id === r.id).map((u) => u.label)],
    })),
  };
});

export const setHomeVsl = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid, enabled: z.boolean() }).parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const admin = await requireAdmin();
    if (data.enabled) {
      const video = await queryOne<{ status: string; visibility: string }>("SELECT status, visibility FROM videos WHERE id = $1", [data.id]);
      if (video?.status !== "ready" || video.visibility !== "public") {
        return { ok: false, error: "A VSL precisa estar pronta e marcada como pública." };
      }
    }
    const home = await getSetting<Partial<HomeSettings>>("home", {});
    await setSetting("home", selectHomeVsl(home, data.id, data.enabled));
    await audit(admin.id, data.enabled ? "video.vsl.ativar" : "video.vsl.desativar", "video", data.id);
    return { ok: true };
  });

export const startVideoUpload = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        title: z.string().trim().min(1).max(200),
        filename: z.string().min(1).max(300),
        size: z.number().int().positive(),
        visibility: z.enum(["public", "members"]),
        replaceId: uuid.optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const result = await beginUpload({ ...data, maxUploadMb: (await getSite()).max_upload_mb });
    if ("id" in result) await audit(admin.id, data.replaceId ? "video.substituir" : "video.enviar", "video", result.id, { arquivo: data.filename });
    return result;
  });

export const completeVideoUpload = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    return finishUpload(data.id);
  });

export const updateVideo = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid, title: z.string().trim().min(1).max(200), visibility: z.enum(["public", "members"]), inCarousel: z.boolean() }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    await query("UPDATE videos SET title = $2, visibility = $3, in_carousel = $4, updated_at = now() WHERE id = $1", [
      data.id,
      data.title,
      data.visibility,
      data.inCarousel && data.visibility === "public",
    ]);
    if (data.visibility !== "public") {
      const home = await getSetting<Partial<HomeSettings>>("home", {});
      if (home.video_id === data.id) await setSetting("home", selectHomeVsl(home, data.id, false));
    }
    return { ok: true };
  });

export const retryVideo = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    await requireAdmin();
    const v = await queryOne<{ status: string; storage_path: string | null }>("SELECT status, storage_path FROM videos WHERE id = $1", [data.id]);
    if (!v || v.status !== "failed" || !v.storage_path) return { ok: false, error: "Este vídeo não pode ser reprocessado. Envie o arquivo novamente." };
    await enqueue(data.id);
    return { ok: true };
  });

export const deleteVideo = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ id: uuid }).parse(d))
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const home = await getSetting<Partial<HomeSettings>>("home", {});
    if (home.video_id === data.id) await setSetting("home", { ...home, video_id: null });
    await query("DELETE FROM videos WHERE id = $1", [data.id]);
    await removeVideoFiles(data.id);
    await audit(admin.id, "video.excluir", "video", data.id);
    return { ok: true };
  });

/* ---------- integrações ---------- */

export const getIntegrations = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  const meta = await getMeta();
  const events = await query<{ id: string; event_name: string; event_id: string; status: string; response: string | null; created_at: Date }>(
    "SELECT id, event_name, event_id, status, response, created_at FROM meta_events ORDER BY created_at DESC LIMIT 50",
  );
  return {
    enabled: meta.enabled,
    pixelId: meta.pixel_id,
    hasToken: !!meta.token_enc,
    testEventCode: meta.test_event_code,
    environment: meta.environment,
    events,
  };
});

export const saveIntegrations = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        enabled: z.boolean(),
        pixelId: z.string().trim().max(40).regex(/^\d*$/, "O Pixel ID tem apenas números."),
        token: z.string().trim().max(600),
        testEventCode: z.string().trim().max(40),
        environment: z.string().trim().max(40),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const admin = await requireAdmin();
    const current = await getMeta();
    await setSetting("meta", {
      enabled: data.enabled,
      pixel_id: data.pixelId,
      token_enc: data.token ? await encrypt(data.token) : current.token_enc,
      test_event_code: data.testEventCode,
      environment: data.environment,
    });
    await audit(admin.id, "integracao.meta.salvar", "setting", "meta", { ativa: data.enabled, token_alterado: !!data.token });
    return { ok: true };
  });

export const sendTestMetaEvent = createServerFn({ method: "POST" }).handler(async () => {
  await requireAdmin();
  return sendMetaEvent({ event_name: "PageView", event_id: `teste-${randomToken(6)}`, url: appUrl() });
});

/* ---------- logs e segurança ---------- */

export const getLogs = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ type: z.enum(["audit", "webhooks", "logins"]), page: z.number().int().min(1) }).parse(d))
  .handler(async ({ data }) => {
    await requireAdmin();
    const offset = (data.page - 1) * PAGE;
    if (data.type === "audit") {
      const total = await queryOne<{ n: number }>("SELECT count(*)::int AS n FROM admin_audit_logs");
      const rows = await query<{ id: string; ts: Date; title: string; detail: string }>(
        `SELECT a.id, a.created_at AS ts, a.action AS title,
                COALESCE(u.email, 'sistema') || ' · ' || COALESCE(a.target_type, '') || ' ' || COALESCE(a.target_id, '') || ' · ' || a.details::text || ' · IP ' || COALESCE(a.ip_address, '') AS detail
           FROM admin_audit_logs a LEFT JOIN users u ON u.id = a.admin_user_id ORDER BY a.created_at DESC LIMIT ${PAGE} OFFSET $1`,
        [offset],
      );
      return { rows, total: total?.n ?? 0, pageSize: PAGE };
    }
    if (data.type === "webhooks") {
      const total = await queryOne<{ n: number }>("SELECT count(*)::int AS n FROM payment_webhooks");
      const rows = await query<{ id: string; ts: Date; title: string; detail: string }>(
        `SELECT id, received_at AS ts, provider || ' · ' || processing_status AS title,
                'Pedido ' || COALESCE(payload->>'order_nsu', '?') || ' · transação ' || external_event_id || COALESCE(' · ' || error_message, '') AS detail
           FROM payment_webhooks ORDER BY received_at DESC LIMIT ${PAGE} OFFSET $1`,
        [offset],
      );
      return { rows, total: total?.n ?? 0, pageSize: PAGE };
    }
    const total = await queryOne<{ n: number }>("SELECT count(*)::int AS n FROM login_attempts");
    const rows = await query<{ id: string; ts: Date; title: string; detail: string }>(
      `SELECT id, created_at AS ts, CASE WHEN success THEN 'Login realizado' ELSE 'Falha de login' END AS title,
              email || ' · IP ' || COALESCE(ip_address, '') AS detail
         FROM login_attempts ORDER BY created_at DESC LIMIT ${PAGE} OFFSET $1`,
      [offset],
    );
    return { rows, total: total?.n ?? 0, pageSize: PAGE };
  });

export const getSecurity = createServerFn({ method: "GET" }).handler(async () => {
  const admin = await requireAdmin();
  const sessions = await query<{ id: string; ip_address: string | null; user_agent: string | null; created_at: Date; expires_at: Date }>(
    "SELECT id, ip_address, user_agent, created_at, expires_at FROM sessions WHERE user_id = $1 AND expires_at > now() ORDER BY created_at DESC",
    [admin.id],
  );
  const failed = await queryOne<{ n: number }>(
    "SELECT count(*)::int AS n FROM login_attempts WHERE success = false AND created_at > now() - interval '24 hours'",
  );
  return { email: admin.email, sessions, failedLast24h: failed?.n ?? 0 };
});

export const revokeOtherSessions = createServerFn({ method: "POST" }).handler(async () => {
  const admin = await requireAdmin();
  await query("DELETE FROM sessions WHERE user_id = $1", [admin.id]);
  await createSession({ id: admin.id, role: "admin" });
  await audit(admin.id, "seguranca.encerrar_sessoes", "user", admin.id);
  return { ok: true };
});
