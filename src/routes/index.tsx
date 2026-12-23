import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Benefits, VideoPlaceholder } from "@/components/site/Benefits";
import { Brand, SiteFooter } from "@/components/site/Brand";
import { ClipBackdrop, ClipCarousel } from "@/components/site/ClipCarousel";
import { Button } from "@/components/ui/button";
import { VideoPlayer, type VideoPlayerHandle } from "@/components/VideoPlayer";
import { usePageTracking } from "@/hooks/use-tracking";
import { getHome } from "@/lib/public.functions";
import { track } from "@/lib/tracking";
import { formatBRL } from "@/lib/types";
import { cn } from "@/lib/utils";

const TITLE = "GRAVE & GANHE — Participe do treinamento das inteligências artificiais";
const DESCRIPTION =
  "Conheça como atividades simples do cotidiano podem fazer parte de projetos de coleta de vídeos e dados para inteligência artificial.";

export const Route = createFileRoute("/")({
  loader: () => getHome(),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Home,
});

function Home() {
  const { home, video, carousel, offer } = Route.useLoaderData();
  const player = useRef<VideoPlayerHandle>(null);
  const [opened, setOpened] = useState(false);
  const [showContent, setShowContent] = useState(false);
  const [started, setStarted] = useState(false);
  // O valor só aparece no terceiro clique.
  const [priced, setPriced] = useState(false);
  usePageTracking();

  useEffect(() => {
    if (!opened) return;
    const t = setTimeout(() => setShowContent(true), home.cta_delay_seconds * 1000);
    return () => clearTimeout(t);
  }, [opened, home.cta_delay_seconds]);

  const open = () => {
    // O clique do visitante autoriza a reprodução com áudio.
    player.current?.play();
    setOpened(true);
    window.scrollTo({ top: 0 });
  };

  const start = () => {
    // Troca o vídeo de apresentação pelo carrossel de vídeos mudos.
    setStarted(true);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-5 py-5">
        <Brand />
        <Link to="/acesso" className="text-sm font-semibold text-foreground hover:text-primary">
          Área do aluno
        </Link>
      </header>

      <main className="flex-1">
        {!opened && (
          <section className="relative isolate">
            <ClipBackdrop clips={carousel} />
            <div className="relative mx-auto flex min-h-[72vh] max-w-3xl flex-col items-center justify-center px-5 pb-16 text-center">
            <h1 className="animate-rise text-4xl leading-[1.08] font-extrabold text-balance text-foreground sm:text-6xl">
              {home.hero_title}
            </h1>
            <p className="animate-rise mt-6 max-w-2xl text-lg text-pretty text-muted-foreground [animation-delay:120ms] sm:text-xl">
              {home.hero_subtitle}
            </p>
            <Button variant="cta" size="xl" onClick={open} className="animate-rise mt-10 [animation-delay:240ms]">
              {home.hero_button}
            </Button>
            </div>
          </section>
        )}

        {/* O player fica montado desde o início para que o clique inicie o vídeo com áudio. */}
        {!started && (
          <section className={cn("mx-auto w-full max-w-4xl px-4 pt-2 pb-8 text-center sm:px-5", !opened && "hidden")}>
            {home.video_title && (
              <h1 className="mx-auto mb-5 max-w-md text-3xl leading-[1.1] font-extrabold text-balance sm:text-4xl">{home.video_title}</h1>
            )}
            {video ? (
              <VideoPlayer
                ref={player}
                video={video}
                showControls={home.show_controls}
                allowFullscreen={false}
                onFirstPlay={() => track("VideoPlay")}
                className="mx-auto aspect-[9/16] h-[min(74svh,42rem)] w-auto max-w-full"
              />
            ) : (
              <VideoPlaceholder className="mx-auto aspect-[9/16] h-[min(74svh,42rem)] w-auto max-w-full" />
            )}
            {showContent && (
              <Button variant="cta" size="xl" onClick={start} className="animate-rise mt-6 w-full max-w-sm">
                {home.cta_button}
              </Button>
            )}
          </section>
        )}

        {started && (
          <section className="animate-rise mx-auto w-full max-w-5xl pt-2 pb-10 text-center">
            {home.video_title && (
              <h1 className="mx-auto mb-5 max-w-md px-5 text-3xl leading-[1.1] font-extrabold text-balance sm:text-4xl">{home.video_title}</h1>
            )}
            {carousel.length > 0 && <ClipCarousel clips={carousel} />}
            {offer && !priced && (
              <div className="px-5">
                <Button variant="cta" size="xl" onClick={() => setPriced(true)} className="mt-6 w-full max-w-sm">
                  QUERO PARTICIPAR <ArrowRight className="size-5!" />
                </Button>
              </div>
            )}
            {offer && priced && (
              <div className="animate-rise mx-auto mt-6 max-w-sm px-5">
                <div className="rounded-3xl border border-border bg-background p-6 shadow-soft">
                  <p className="text-sm font-bold tracking-wide text-primary uppercase">{offer.name}</p>
                  <p className="mt-2 font-display text-5xl font-extrabold tabular-nums">{formatBRL(offer.price_cents)}</p>
                  <p className="mt-1 text-sm text-muted-foreground">Pagamento único · Pix ou cartão</p>
                  <Button asChild variant="cta" size="xl" className="mt-5 w-full">
                    <Link to="/cadastro" search={{ oferta: offer.slug }} onClick={() => track("BuyClick", { offer: offer.slug })}>
                      {offer.button_text} <ArrowRight className="size-5!" />
                    </Link>
                  </Button>
                </div>
              </div>
            )}
          </section>
        )}

        {started && home.show_content_below && (
          <>
            <section className="animate-rise bg-cream">
              <div className="mx-auto max-w-4xl px-5 py-16 text-center">
                <h2 className="text-3xl leading-tight font-extrabold text-balance sm:text-5xl">{home.content_title}</h2>
                <p className="mx-auto mt-5 max-w-2xl text-lg text-pretty text-muted-foreground">{home.content_description}</p>
                <div className="mt-10 text-left">
                  <Benefits />
                </div>
              </div>
            </section>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
