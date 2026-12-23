import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Clock, RefreshCw } from "lucide-react";
import { useEffect } from "react";
import { z } from "zod";
import { AuthShell } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { getOrderStatus } from "@/lib/public.functions";
import { formatBRL } from "@/lib/types";

// A InfinitePay devolve o comprador para cá com os dados da transação na URL.
export const Route = createFileRoute("/pagamento-pendente")({
  validateSearch: z.object({
    pedido: z.string().optional(),
    order_nsu: z.string().optional(),
    transaction_nsu: z.string().optional(),
    slug: z.string().optional(),
    receipt_url: z.string().optional(),
    capture_method: z.string().optional(),
  }),
  head: () => ({
    meta: [
      { title: "Aguardando pagamento — GRAVE & GANHE" },
      { name: "description", content: "Acompanhe a confirmação do seu pagamento." },
      { property: "og:title", content: "Aguardando pagamento — GRAVE & GANHE" },
      { property: "og:description", content: "Acompanhe a confirmação do seu pagamento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Pending,
});

function Pending() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const orderNumber = search.pedido ?? search.order_nsu ?? "";
  const fetchStatus = useServerFn(getOrderStatus);
  const { data, isFetching, refetch, isFetched } = useQuery({
    queryKey: ["order-status", orderNumber, search.transaction_nsu ?? ""],
    enabled: !!orderNumber,
    refetchInterval: 5000,
    queryFn: () =>
      fetchStatus({
        data: {
          orderNumber,
          ...(search.transaction_nsu ? { transactionNsu: search.transaction_nsu } : {}),
          ...(search.slug ? { slug: search.slug } : {}),
          ...(search.receipt_url ? { receiptUrl: search.receipt_url } : {}),
        },
      }),
  });

  useEffect(() => {
    if (!data) return;
    if (data.status === "paid") void navigate({ to: "/pagamento-aprovado", search: { pedido: orderNumber }, replace: true });
    else if (data.status !== "pending") void navigate({ to: "/pagamento-erro", search: { pedido: orderNumber }, replace: true });
  }, [data, navigate, orderNumber]);

  if (!orderNumber || (isFetched && !data)) {
    return (
      <AuthShell title="Pedido não encontrado" subtitle="Não localizamos este pedido. Se você já pagou, entre na sua conta.">
        <Button asChild variant="cta" size="xl" className="w-full">
          <Link to="/acesso">ENTRAR NA MINHA CONTA</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Aguardando pagamento" subtitle="Assim que o pagamento for confirmado, seu acesso é liberado automaticamente. Esta tela se atualiza sozinha.">
      <div className="flex flex-col items-center gap-4 rounded-2xl bg-cream px-5 py-7 text-center">
        <Clock className="size-10 text-warning" />
        {data && (
          <p className="text-sm">
            <span className="font-semibold">{data.productName}</span>
            <br />
            <span className="font-display text-2xl font-extrabold tabular-nums">{formatBRL(data.amountCents)}</span>
          </p>
        )}
        <p className="text-xs text-muted-foreground">Pedido {orderNumber}</p>
      </div>
      <div className="mt-5 space-y-3">
        <Button variant="outline" className="h-12 w-full rounded-full" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw className={isFetching ? "animate-spin" : ""} /> Atualizar situação
        </Button>
        {data?.checkoutUrl && (
          <Button asChild variant="cta" size="xl" className="w-full">
            <a href={data.checkoutUrl}>IR PARA O PAGAMENTO</a>
          </Button>
        )}
      </div>
    </AuthShell>
  );
}
