import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Benefits, VideoPlaceholder } from "@/components/site/Benefits";
import { Brand, SiteFooter } from "@/components/site/Brand";
import { Button } from "@/components/ui/button";
import { VideoPlayer, type VideoPlayerHandle } from "@/components/VideoPlayer";
import { usePageTracking } from "@/hooks/use-tracking";
import { getHome } from "@/lib/public.functions";
import { track } from "@/lib/tracking";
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
  const { home, video, offerSlug } = Route.useLoaderData();
  const player = useRef<VideoPlayerHandle>(null);
  const [opened, setOpened] = useState(false);
  const [showContent, setShowContent] = useState(false);
  usePageTracking();

  useEffect(() => {
    if (!opened || !home.show_content_below) return;
    const t = setTimeout(() => setShowContent(true), home.cta_delay_seconds * 1000);
    return () => clearTimeout(t);
  }, [opened, home.show_content_below, home.cta_delay_seconds]);

  const open = () => {
    // O clique do visitante autoriza a reprodução com áudio.
    player.current?.play();
    setOpened(true);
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
          <section className="mx-auto flex min-h-[72vh] max-w-3xl flex-col items-center justify-center px-5 pb-16 text-center">
            <h1 className="animate-rise text-4xl leading-[1.08] font-extrabold text-balance text-foreground sm:text-6xl">
              {home.hero_title}
            </h1>
            <p className="animate-rise mt-6 max-w-2xl text-lg text-pretty text-muted-foreground [animation-delay:120ms] sm:text-xl">
              {home.hero_subtitle}
            </p>
            <Button variant="cta" size="xl" onClick={open} className="animate-rise mt-10 [animation-delay:240ms]">
              {home.hero_button}
            </Button>
          </section>
        )}

        {/* O player fica montado desde o início para que o clique inicie o vídeo com áudio. */}
        <section className={cn("mx-auto w-full max-w-4xl px-4 pt-2 pb-10 sm:px-5", !opened && "hidden")}>
          {video ? (
            <VideoPlayer ref={player} video={video} showControls={home.show_controls} onFirstPlay={() => track("VideoPlay")} />
          ) : (
            <VideoPlaceholder />
          )}
        </section>

        {opened && showContent && (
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
            {offerSlug && (
              <section className="mx-auto max-w-3xl px-5 py-16 text-center">
                <h2 className="text-2xl font-extrabold text-balance sm:text-4xl">Pronto para dar o primeiro passo?</h2>
                <p className="mx-auto mt-4 max-w-xl text-muted-foreground">
                  Veja o que está incluído no treinamento e comece hoje mesmo, no seu ritmo.
                </p>
                <Button asChild variant="cta" size="xl" className="mt-8">
                  <Link to="/$oferta" params={{ oferta: offerSlug }} onClick={() => track("BuyClick", { offer: offerSlug })}>
                    {home.cta_button} <ArrowRight className="size-5!" />
                  </Link>
                </Button>
              </section>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
