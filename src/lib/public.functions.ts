import { createServerFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import {
  appUrl,
  clientIp,
  createSession,
  currentUser,
  destroySession,
  hashPassword,
  isLoginBlocked,
  randomToken,
  recordLogin,
  sha256,
  verifyPassword,
} from "./auth.server";
import { query, queryOne } from "./db.server";
import { sendMail } from "./mailer.server";
import { sendMetaEvent } from "./meta.server";
import { createCheckoutLink, newOrderNumber, verifyAndConfirm } from "./payments.server";
import { getMeta, getSetting, getSite } from "./settings.server";
import { HOME_DEFAULT, PRODUCT_PAGE_DEFAULT, orderAmount, passwordProblem, upsellFor, type HomeSettings, type ProductPage } from "./types";
import { resolveVideo } from "./videos.server";

interface ProductRow {
  id: string;
  slug: string;
  name: string;
  description: string;
  price_cents: number;
  active: boolean;
  video_id: string | null;
  page: Partial<ProductPage>;
}

export const getPublicConfig = createServerFn({ method: "GET" }).handler(async () => {
  const [meta, site] = await Promise.all([getMeta(), getSite()]);
  return {
    pixelId: meta.enabled && meta.pixel_id ? meta.pixel_id : null,
    contactEmail: site.contact_email,
    contactWhatsapp: site.contact_whatsapp,
    companyName: site.company_name,
  };
});

export const getHome = createServerFn({ method: "GET" }).handler(async () => {
  const home: HomeSettings = { ...HOME_DEFAULT, ...(await getSetting<Partial<HomeSettings>>("home", {})) };
  const video = await resolveVideo(home.video_id, home.external_video_url, home.cover_url);
  // O preço vem sempre do servidor, nunca do navegador.
  type HomeOffer = { slug: string; name: string; price_cents: number; page: Partial<ProductPage> };
  const row =
    (await queryOne<HomeOffer>("SELECT slug, name, price_cents, page FROM products WHERE slug = $1 AND active", [home.cta_offer])) ??
    (await queryOne<HomeOffer>("SELECT slug, name, price_cents, page FROM products WHERE active ORDER BY price_cents LIMIT 1"));
  const offer = row
    ? { slug: row.slug, name: row.name, price_cents: row.price_cents, button_text: row.page.button_text || PRODUCT_PAGE_DEFAULT.button_text, upsell: upsellFor(row.slug) }
    : null;
  const clips = await query<{ id: string; thumbnail_path: string | null }>(
    "SELECT id, thumbnail_path FROM videos WHERE in_carousel AND status = 'ready' AND visibility = 'public' ORDER BY created_at LIMIT 12",
  );
  const carousel = clips.map((c) => ({
    id: c.id,
    url: `/media/${c.id}/hls/master.m3u8`,
    poster: c.thumbnail_path ? `/media/${c.id}/thumbnails/cover.jpg` : null,
  }));
  return { home, video, carousel, offer };
});

export const getOffer = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string().max(60) }).parse(d))
  .handler(async ({ data }) => {
    const p = await queryOne<ProductRow>("SELECT * FROM products WHERE slug = $1 AND active", [data.slug]);
    if (!p) return null;
    const page: ProductPage = { ...PRODUCT_PAGE_DEFAULT, ...p.page };
    const video = await resolveVideo(p.video_id, page.external_video_url, page.cover_url);
    return { slug: p.slug, name: p.name, description: p.description, price_cents: p.price_cents, page, video, upsell: upsellFor(p.slug) };
  });

const TRACKED = ["PageView", "VideoPlay", "BuyClick", "SignupStarted", "InitiateCheckout"] as const;

export const trackEvent = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        session: z.string().min(8).max(64),
        name: z.enum(TRACKED),
        url: z.string().max(500),
        eventId: z.string().min(8).max(80),
        referrer: z.string().max(500).optional(),
        offer: z.string().max(60).optional(),
        fbp: z.string().max(200).optional(),
        fbc: z.string().max(300).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const user = await currentUser();
    let value: number | undefined;
    if (data.offer) {
      const p = await queryOne<{ price_cents: number }>("SELECT price_cents FROM products WHERE slug = $1", [data.offer]);
      if (p) value = p.price_cents / 100;
    }
    await query(
      `INSERT INTO sales_events (session_id, user_id, event_name, page_url, event_id, metadata)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)`,
      [
        data.session,
        user?.id ?? null,
        data.name,
        data.url,
        data.eventId,
        JSON.stringify({ referrer: data.referrer ?? "", offer: data.offer ?? null, value: value ?? null }),
      ],
    );
    if (data.name === "PageView" || data.name === "InitiateCheckout") {
      void sendMetaEvent({
        event_name: data.name,
        event_id: data.eventId,
        url: data.url,
        email: user?.email,
        phone: user?.phone,
        ip: clientIp(),
        user_agent: getRequestHeader("user-agent"),
        fbp: data.fbp,
        fbc: data.fbc,
        ...(data.name === "InitiateCheckout" && value !== undefined
          ? { custom_data: { value, currency: "BRL", content_ids: [data.offer], content_type: "product" } }
          : {}),
      }).catch(() => undefined);
    }
    return { ok: true };
  });

export const registerBuyer = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        name: z.string().trim().min(3).max(120),
        phone: z.string().trim().min(10).max(20),
        email: z.string().trim().toLowerCase().email().max(200),
        password: z.string().min(8).max(100),
        offer: z.string().max(60),
        addon: z.boolean().optional(),
        session: z.string().max(64),
        accepted: z.literal(true),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: true; orderNumber: string } | { ok: false; error: string; goLogin?: boolean }> => {
    const problem = passwordProblem(data.password);
    if (problem) return { ok: false, error: problem };
    const product = await queryOne<ProductRow>("SELECT * FROM products WHERE slug = $1 AND active", [data.offer]);
    if (!product) return { ok: false, error: "Esta oferta não está disponível no momento." };
    const phone = data.phone.replace(/\D/g, "");
    if (phone.length < 10 || phone.length > 13) return { ok: false, error: "Informe o telefone com DDD." };

    let user = await queryOne<{ id: string; role: string; status: string; password_hash: string }>(
      "SELECT id, role, status, password_hash FROM users WHERE email = $1",
      [data.email],
    );
    if (user) {
      const same = user.role === "student" && (await verifyPassword(data.password, user.password_hash));
      if (!same) {
        return { ok: false, goLogin: true, error: "Este e-mail já está cadastrado. Entre na sua conta ou recupere a senha." };
      }
      if (user.status === "active") return { ok: false, goLogin: true, error: "Você já tem acesso ao treinamento. Entre na sua conta." };
      if (user.status === "suspended") return { ok: false, error: "Esta conta está suspensa. Fale com o suporte." };
    } else {
      user = await queryOne(
        `INSERT INTO users (name, email, phone, password_hash) VALUES ($1, $2, $3, $4)
         RETURNING id, role, status, password_hash`,
        [data.name, data.email, phone, await hashPassword(data.password)],
      );
      if (!user) return { ok: false, error: "Não foi possível concluir o cadastro." };
    }

    // O valor é calculado aqui no servidor: preço da oferta mais o adicional, se aceito.
    const amount = orderAmount(product.price_cents, product.slug, data.addon === true);
    let order = await queryOne<{ order_number: string }>(
      `SELECT order_number FROM orders WHERE user_id = $1 AND product_id = $2 AND status = 'pending'
        AND amount_cents = $3 AND addon_cents = $4 ORDER BY created_at DESC LIMIT 1`,
      [user.id, product.id, amount.total, amount.addonCents],
    );
    if (!order) {
      order = await queryOne<{ order_number: string }>(
        `INSERT INTO orders (user_id, product_id, order_number, amount_cents, tracking_session, addon_cents, addon_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING order_number`,
        [user.id, product.id, newOrderNumber(), amount.total, data.session, amount.addonCents, amount.addonName],
      );
    }
    if (!order) return { ok: false, error: "Não foi possível criar o pedido." };
    await query(
      `INSERT INTO sales_events (session_id, user_id, event_name, event_id, metadata)
       VALUES ($1, $2, 'SignupCompleted', $3, $4::jsonb)`,
      [data.session || "sem-sessao", user.id, `signup-${order.order_number}`, JSON.stringify({ offer: product.slug })],
    );
    await createSession({ id: user.id, role: "student" });
    return { ok: true, orderNumber: order.order_number };
  });

export const startCheckout = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ orderNumber: z.string().max(40) }).parse(d))
  .handler(async ({ data }): Promise<{ url: string } | { error: string }> => {
    const user = await currentUser();
    if (!user) return { error: "Sua sessão expirou. Entre na sua conta para continuar." };
    const owns = await queryOne("SELECT 1 FROM orders WHERE order_number = $1 AND user_id = $2", [data.orderNumber, user.id]);
    if (!owns) return { error: "Pedido não encontrado." };
    return createCheckoutLink(data.orderNumber, appUrl());
  });

export const getOrderStatus = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        orderNumber: z.string().max(40),
        transactionNsu: z.string().max(100).optional(),
        slug: z.string().max(100).optional(),
        receiptUrl: z.string().max(500).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const read = () =>
      queryOne<{ status: string; amount_cents: number; product_name: string; offer: string; checkout_url: string | null; transaction_nsu: string | null; invoice_slug: string | null }>(
        `SELECT o.status, o.amount_cents, p.name AS product_name, p.slug AS offer, o.checkout_url, o.transaction_nsu, o.invoice_slug
           FROM orders o JOIN products p ON p.id = o.product_id WHERE o.order_number = $1`,
        [data.orderNumber],
      );
    let order = await read();
    if (!order) return null;
    // O retorno do navegador nunca libera acesso: a confirmação vem da consulta oficial.
    const nsu = data.transactionNsu ?? order.transaction_nsu;
    const slug = data.slug ?? order.invoice_slug;
    if (order.status === "pending" && nsu && slug) {
      if (!order.transaction_nsu) {
        await query("UPDATE orders SET transaction_nsu = $2, invoice_slug = $3 WHERE order_number = $1 AND status = 'pending'", [
          data.orderNumber,
          nsu,
          slug,
        ]);
      }
      await verifyAndConfirm(data.orderNumber, nsu, slug, data.receiptUrl ?? null);
      order = await read();
      if (!order) return null;
    }
    return {
      status: order.status,
      amountCents: order.amount_cents,
      productName: order.product_name,
      offer: order.offer,
      checkoutUrl: order.status === "pending" ? order.checkout_url : null,
      purchaseEventId: order.status === "paid" ? `purchase-${data.orderNumber}` : null,
    };
  });

export const login = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(100), admin: z.boolean().optional() }).parse(d),
  )
  .handler(async ({ data }): Promise<{ ok: true; status: string; mustChange: boolean } | { ok: false; error: string }> => {
    if (await isLoginBlocked(data.email)) {
      return { ok: false, error: "Muitas tentativas. Aguarde 15 minutos e tente novamente." };
    }
    const user = await queryOne<{ id: string; role: string; status: string; password_hash: string; must_change_password: boolean }>(
      "SELECT id, role, status, password_hash, must_change_password FROM users WHERE email = $1",
      [data.email],
    );
    const valid = user ? await verifyPassword(data.password, user.password_hash) : false;
    const roleOk = user ? (data.admin ? user.role === "admin" : true) : false;
    await recordLogin(data.email, valid && roleOk);
    if (!user || !valid || !roleOk) return { ok: false, error: "E-mail ou senha incorretos." };
    if (user.status === "suspended") return { ok: false, error: "Esta conta está suspensa. Fale com o suporte." };
    await createSession(user);
    return { ok: true, status: user.status, mustChange: user.must_change_password };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  await destroySession();
  return { ok: true };
});

export const getMe = createServerFn({ method: "GET" }).handler(async () => currentUser());

export const requestPasswordReset = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: z.string().trim().toLowerCase().email().max(200) }).parse(d))
  .handler(async ({ data }) => {
    const user = await queryOne<{ id: string; name: string }>("SELECT id, name FROM users WHERE email = $1 AND status <> 'suspended'", [
      data.email,
    ]);
    if (user) {
      const recent = await queryOne<{ n: number }>(
        "SELECT count(*)::int AS n FROM password_resets WHERE user_id = $1 AND created_at > now() - interval '15 minutes'",
        [user.id],
      );
      if ((recent?.n ?? 0) < 3) {
        const token = randomToken();
        await query("INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES ($1, $2, now() + interval '1 hour')", [
          user.id,
          sha256(token),
        ]);
        await sendMail(
          data.email,
          "Recuperação de senha — GRAVE & GANHE",
          `Olá, ${user.name}!\n\nPara criar uma nova senha, acesse o link abaixo (válido por 1 hora):\n\n${appUrl()}/redefinir-senha?token=${token}\n\nSe você não pediu a recuperação, ignore este e-mail.`,
        );
      }
    }
    // Resposta igual para qualquer e-mail, para não revelar quem está cadastrado.
    return { ok: true };
  });

export const resetPassword = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().min(20).max(200), password: z.string().min(8).max(100) }).parse(d))
  .handler(async ({ data }): Promise<{ ok: boolean; error?: string }> => {
    const problem = passwordProblem(data.password);
    if (problem) return { ok: false, error: problem };
    const row = await queryOne<{ id: string; user_id: string }>(
      "SELECT id, user_id FROM password_resets WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()",
      [sha256(data.token)],
    );
    if (!row) return { ok: false, error: "Este link expirou ou já foi usado. Peça uma nova recuperação." };
    await query("UPDATE users SET password_hash = $2, must_change_password = false, updated_at = now() WHERE id = $1", [
      row.user_id,
      await hashPassword(data.password),
    ]);
    await query("UPDATE password_resets SET used_at = now() WHERE id = $1", [row.id]);
    await query("DELETE FROM sessions WHERE user_id = $1", [row.user_id]);
    return { ok: true };
  });
