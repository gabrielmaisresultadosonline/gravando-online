import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { Benefits, VideoPlaceholder } from "@/components/site/Benefits";
import { Brand, SiteFooter } from "@/components/site/Brand";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { VideoPlayer } from "@/components/VideoPlayer";
import { usePageTracking } from "@/hooks/use-tracking";
import { getOffer } from "@/lib/public.functions";
import { track } from "@/lib/tracking";
import { formatBRL } from "@/lib/types";

export const Route = createFileRoute("/$oferta")({
  loader: async ({ params }) => {
    if (!/^oferta-[a-z0-9-]{1,40}$/.test(params.oferta)) throw notFound();
    const offer = await getOffer({ data: { slug: params.oferta } });
    if (!offer) throw notFound();
    return offer;
  },
  head: ({ loaderData }) => {
    const title = loaderData ? `${loaderData.page.headline || loaderData.name} — GRAVE & GANHE` : "Oferta — GRAVE & GANHE";
    const description = loaderData?.page.subheadline || "Treinamento GRAVE & GANHE.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(loaderData ? [] : [{ name: "robots", content: "noindex" }]),
      ],
    };
  },
  component: OfferPage,
});

function OfferPage() {
  const offer = Route.useLoaderData();
  const { page } = offer;
  usePageTracking(offer.slug);
  const [showBuy, setShowBuy] = useState(page.cta_delay_seconds === 0 || !offer.video);
  const [played, setPlayed] = useState(false);

  useEffect(() => {
    if (!played || showBuy) return;
    const t = setTimeout(() => setShowBuy(true), page.cta_delay_seconds * 1000);
    return () => clearTimeout(t);
  }, [played, showBuy, page.cta_delay_seconds]);

  const buy = (
    <Button asChild variant="cta" size="xl" className="w-full sm:w-auto">
      <Link to="/cadastro" search={{ oferta: offer.slug }} onClick={() => track("BuyClick", { offer: offer.slug })}>
        {page.button_text}
      </Link>
    </Button>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <Brand />
        <Link to="/acesso" className="text-sm font-semibold hover:text-primary">
          Área do aluno
        </Link>
      </header>
      <main className="flex-1">
        <section className="mx-auto max-w-4xl px-4 pt-4 pb-12 text-center sm:px-5">
          <h1 className="text-3xl leading-tight font-extrabold text-balance sm:text-5xl">{page.headline || offer.name}</h1>
          {page.subheadline && <p className="mx-auto mt-4 max-w-2xl text-lg text-pretty text-muted-foreground">{page.subheadline}</p>}
          <div className="mt-8">
            {offer.video ? (
              <VideoPlayer
                video={offer.video}
                showControls={page.show_controls}
                onFirstPlay={() => {
                  setPlayed(true);
                  track("VideoPlay", { offer: offer.slug });
                }}
              />
            ) : (
              <VideoPlaceholder />
            )}
          </div>
        </section>

        {showBuy && (
          <>
            <section className="animate-rise bg-cream">
              <div className="mx-auto grid max-w-5xl gap-10 px-5 py-16 md:grid-cols-[minmax(0,1fr)_22rem] md:items-start">
                <div>
                  {page.presentation && <p className="text-lg leading-relaxed text-pretty text-foreground/90">{page.presentation}</p>}
                  <div className="mt-8">
                    <Benefits />
                  </div>
                  {page.image_url && (
                    <img src={page.image_url} alt={offer.name} loading="lazy" className="mt-8 w-full rounded-3xl border border-border" />
                  )}
                </div>
                <aside className="rounded-3xl border border-border bg-background p-7 text-center shadow-soft md:sticky md:top-6">
                  <p className="text-sm font-bold tracking-wide text-primary uppercase">{offer.name}</p>
                  <p className="mt-4 font-display text-5xl font-extrabold tabular-nums">{formatBRL(offer.price_cents)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">Pagamento único · Pix ou cartão</p>
                  {page.offer_description && <p className="mt-5 text-sm text-foreground/80">{page.offer_description}</p>}
                  <div className="mt-6 [&>a]:w-full">{buy}</div>
                  <p className="mt-4 text-xs text-muted-foreground">Acesso liberado automaticamente após a confirmação do pagamento.</p>
                </aside>
              </div>
            </section>

            {page.testimonials.length > 0 && (
              <section className="mx-auto max-w-5xl px-5 py-16">
                <h2 className="text-center text-2xl font-extrabold sm:text-3xl">O que os alunos dizem</h2>
                <div className="mt-8 grid gap-4 sm:grid-cols-2">
                  {page.testimonials.map((t, i) => (
                    <figure key={i} className="rounded-3xl border border-border p-6">
                      <blockquote className="text-foreground/90">“{t.text}”</blockquote>
                      <figcaption className="mt-4 text-sm font-bold">{t.name}</figcaption>
                    </figure>
                  ))}
                </div>
              </section>
            )}

            {page.guarantee && (
              <section className="mx-auto max-w-3xl px-5 py-12">
                <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-4 rounded-3xl border border-primary/30 bg-primary-soft p-6">
                  <ShieldCheck className="size-9 text-primary" />
                  <div>
                    <h2 className="text-lg font-bold">Garantia</h2>
                    <p className="mt-1 text-foreground/80">{page.guarantee}</p>
                  </div>
                </div>
              </section>
            )}

            {page.faq.length > 0 && (
              <section className="mx-auto max-w-3xl px-5 py-12">
                <h2 className="text-center text-2xl font-extrabold sm:text-3xl">Perguntas frequentes</h2>
                <Accordion type="single" collapsible className="mt-6">
                  {page.faq.map((f, i) => (
                    <AccordionItem key={i} value={`f${i}`}>
                      <AccordionTrigger className="text-left text-base font-semibold">{f.q}</AccordionTrigger>
                      <AccordionContent className="text-base text-muted-foreground">{f.a}</AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </section>
            )}

            <section className="mx-auto max-w-3xl px-5 pt-4 pb-20 text-center">{buy}</section>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
