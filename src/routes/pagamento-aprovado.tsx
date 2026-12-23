import { createFileRoute, Link, redirect } from "@tanstack/react-router";
import { CheckCircle2 } from "lucide-react";
import { useEffect } from "react";
import { z } from "zod";
import { AuthShell } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { usePageTracking } from "@/hooks/use-tracking";
import { getOrderStatus } from "@/lib/public.functions";
import { pixelTrack } from "@/lib/tracking";

export const Route = createFileRoute("/pagamento-aprovado")({
  validateSearch: z.object({ pedido: z.string().optional() }),
  loaderDeps: ({ search }) => ({ pedido: search.pedido }),
  loader: async ({ deps }) => {
    if (!deps.pedido) throw redirect({ to: "/acesso" });
    // Só mostra esta página quando o servidor confirma que o pedido está pago.
    const order = await getOrderStatus({ data: { orderNumber: deps.pedido } });
    if (!order || order.status !== "paid") throw redirect({ to: "/pagamento-pendente", search: { pedido: deps.pedido } });
    return { ...order, orderNumber: deps.pedido };
  },
  head: () => ({
    meta: [
      { title: "Pagamento aprovado — GRAVE & GANHE" },
      { name: "description", content: "Seu pagamento foi aprovado e o acesso ao treinamento está liberado." },
      { property: "og:title", content: "Pagamento aprovado — GRAVE & GANHE" },
      { property: "og:description", content: "Seu acesso ao treinamento está liberado." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Approved,
});

function Approved() {
  const order = Route.useLoaderData();
  const { ready } = usePageTracking();

  // Pixel de compra: só com pagamento confirmado pelo servidor, uma única vez por pedido,
  // com o mesmo event_id enviado pela Conversions API.
  useEffect(() => {
    if (!ready || !order.purchaseEventId) return;
    const key = `gg_purchase_${order.orderNumber}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      return;
    }
    pixelTrack("Purchase", { value: order.amountCents / 100, currency: "BRL", content_ids: [order.offer], content_type: "product" }, order.purchaseEventId);
  }, [ready, order]);

  return (
    <AuthShell title="Pagamento aprovado! Seu acesso está liberado." subtitle="Entre com o e-mail e a senha que você cadastrou.">
      <div className="flex flex-col items-center gap-3 rounded-2xl bg-primary-soft px-5 py-7 text-center">
        <CheckCircle2 className="size-12 text-primary" />
        <p className="font-semibold">{order.productName}</p>
        <p className="text-xs text-muted-foreground">Pedido {order.orderNumber}</p>
      </div>
      <Button asChild variant="cta" size="xl" className="mt-6 w-full">
        <Link to="/painel">ACESSAR MEU TREINAMENTO</Link>
      </Button>
    </AuthShell>
  );
}
