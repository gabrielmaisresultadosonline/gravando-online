import { createFileRoute, Link } from "@tanstack/react-router";
import { XCircle } from "lucide-react";
import { z } from "zod";
import { AuthShell } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/pagamento-erro")({
  validateSearch: z.object({ pedido: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Pagamento não concluído — GRAVE & GANHE" },
      { name: "description", content: "O pagamento não foi concluído. Você pode tentar novamente." },
      { property: "og:title", content: "Pagamento não concluído — GRAVE & GANHE" },
      { property: "og:description", content: "O pagamento não foi concluído. Você pode tentar novamente." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PaymentError,
});

function PaymentError() {
  const { pedido } = Route.useSearch();
  return (
    <AuthShell title="O pagamento não foi concluído" subtitle="Nenhum valor foi confirmado para este pedido. Você pode tentar novamente ou falar com o suporte.">
      <div className="flex justify-center rounded-2xl bg-destructive/10 py-7">
        <XCircle className="size-12 text-destructive" />
      </div>
      <div className="mt-6 space-y-3">
        <Button asChild variant="cta" size="xl" className="w-full">
          <Link to="/">VER AS OFERTAS</Link>
        </Button>
        <Button asChild variant="outline" className="h-12 w-full rounded-full">
          <Link to="/contato">Falar com o suporte</Link>
        </Button>
      </div>
      {pedido && <p className="mt-4 text-center text-xs text-muted-foreground">Pedido {pedido}</p>}
    </AuthShell>
  );
}
