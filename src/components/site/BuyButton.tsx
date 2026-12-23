import { Link } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { track } from "@/lib/tracking";
import { formatBRL, type Upsell } from "@/lib/types";

interface Props {
  offer: { slug: string; price_cents: number; upsell: Upsell | null };
  children: ReactNode;
  className?: string;
}

/** Botão de compra. Quando a oferta tem adicional, pergunta antes de seguir para o cadastro. */
export function BuyButton({ offer, children, className }: Props) {
  const [open, setOpen] = useState(false);
  const { upsell } = offer;
  if (!upsell) {
    return (
      <Button asChild variant="cta" size="xl" className={className}>
        <Link to="/cadastro" search={{ oferta: offer.slug }} onClick={() => track("BuyClick", { offer: offer.slug })}>
          {children}
        </Link>
      </Button>
    );
  }
  return (
    <>
      <Button
        variant="cta"
        size="xl"
        className={className}
        onClick={() => {
          track("BuyClick", { offer: offer.slug });
          setOpen(true);
        }}
      >
        {children}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92svh] max-w-sm overflow-y-auto rounded-3xl p-6 text-center">
          <DialogHeader>
            <DialogTitle className="text-center text-2xl leading-tight font-extrabold text-balance">{upsell.question}</DialogTitle>
            <DialogDescription className="text-center text-base text-muted-foreground">
              {upsell.name} por mais <strong className="text-foreground">{formatBRL(upsell.price_cents)}</strong>, no mesmo pagamento.
            </DialogDescription>
          </DialogHeader>
          <img
            src={upsell.image_url}
            alt={upsell.name}
            width={800}
            height={800}
            className="mx-auto aspect-square w-full max-w-64 rounded-2xl border border-border object-cover"
          />
          <p className="text-sm text-muted-foreground">
            Total com o suporte: <strong className="font-display text-lg text-foreground tabular-nums">{formatBRL(offer.price_cents + upsell.price_cents)}</strong>
          </p>
          <div className="grid gap-2">
            <Button asChild variant="cta" size="xl" className="w-full">
              <Link to="/cadastro" search={{ oferta: offer.slug, adicional: "1" }}>
                SIM, ADICIONAR
              </Link>
            </Button>
            <Button asChild variant="ghost" className="h-12 w-full rounded-full font-semibold">
              <Link to="/cadastro" search={{ oferta: offer.slug }}>
                Não, quero só o treinamento
              </Link>
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
