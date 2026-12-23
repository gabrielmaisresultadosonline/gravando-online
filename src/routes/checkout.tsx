import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { AuthShell, FormError } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { getOrderStatus, startCheckout } from "@/lib/public.functions";
import { track } from "@/lib/tracking";

export const Route = createFileRoute("/checkout")({
  validateSearch: z.object({ pedido: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Pagamento — GRAVE & GANHE" },
      { name: "description", content: "Início do pagamento seguro do treinamento GRAVE & GANHE." },
      { property: "og:title", content: "Pagamento — GRAVE & GANHE" },
      { property: "og:description", content: "Início do pagamento seguro." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Checkout,
});

function Checkout() {
  const { pedido } = Route.useSearch();
  const start = useServerFn(startCheckout);
  const status = useServerFn(getOrderStatus);
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const once = useRef(false);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!pedido) return { error: "Pedido não informado." };
      const info = await status({ data: { orderNumber: pedido } });
      if (info) track("InitiateCheckout", { offer: info.offer, value: info.amountCents / 100 });
      return start({ data: { orderNumber: pedido } });
    },
    onSuccess: (r) => {
      if ("url" in r) {
        setUrl(r.url);
        window.location.assign(r.url);
      } else setError(r.error);
    },
    onError: () => setError("Não foi possível iniciar o pagamento. Tente novamente."),
  });

  useEffect(() => {
    if (once.current) return;
    once.current = true;
    mutation.mutate();
  }, [mutation]);

  return (
    <AuthShell title="Pagamento seguro" subtitle="Estamos levando você para o checkout da InfinitePay.">
      {!error && (
        <div className="flex flex-col items-center gap-4 py-6 text-center" role="status">
          <Loader2 className="size-10 animate-spin text-primary" />
          <p className="text-muted-foreground">Aguarde um instante…</p>
          {url && (
            <Button asChild variant="cta" size="xl" className="w-full">
              <a href={url} target="_blank" rel="noopener noreferrer">ABRIR PAGAMENTO</a>
            </Button>
          )}
        </div>
      )}
      {error && (
        <div className="space-y-4">
          <FormError message={error} />
          <Button
            variant="cta"
            size="xl"
            className="w-full"
            disabled={mutation.isPending}
            onClick={() => {
              setError(null);
              mutation.mutate();
            }}
          >
            TENTAR NOVAMENTE
          </Button>
          <Button asChild variant="outline" className="h-12 w-full rounded-full">
            <Link to="/acesso">Entrar na minha conta</Link>
          </Button>
        </div>
      )}
    </AuthShell>
  );
}
