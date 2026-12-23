import { createFileRoute } from "@tanstack/react-router";

// Webhook da InfinitePay. Funciona mesmo que o comprador feche a página.
export const Route = createFileRoute("/api/public/webhooks/infinitepay")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = new URL(request.url).searchParams.get("t") ?? "";
        const raw = await request.text();
        if (raw.length > 100_000) return new Response("payload muito grande", { status: 400 });
        try {
          const { handleInfinitePayWebhook } = await import("@/lib/payments.server");
          const status = await handleInfinitePayWebhook(token, raw);
          return new Response(status === 200 ? "ok" : "erro", { status });
        } catch (e) {
          console.error("[webhook] falha", e instanceof Error ? e.message : e);
          return new Response("erro", { status: 400 });
        }
      },
    },
  },
});
