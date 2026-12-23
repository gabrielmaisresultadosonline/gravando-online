import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CarouselClip } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Vídeo curto, mudo e em repetição, tocando dentro da página (nunca em tela cheia). */
function MutedClip({ clip, className, paused = false }: { clip: CarouselClip; className?: string; paused?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
    const v = ref.current;
    if (paused) v?.pause();
    else if (v?.currentSrc) void v.play().catch(() => undefined);
  }, [paused]);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    // Quem pede menos movimento no aparelho vê só a capa do vídeo.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let destroy: (() => void) | undefined;
    let cancelled = false;
    const start = () => { if (!pausedRef.current) void v.play().catch(() => undefined); };
    if (v.canPlayType("application/vnd.apple.mpegurl")) {
      v.src = clip.url;
      start();
    } else {
      void import("hls.js").then(({ default: Hls }) => {
        if (cancelled || !Hls.isSupported()) return;
        // Vídeos pequenos: começa e fica na qualidade mais leve que cabe no tamanho exibido.
        const hls = new Hls({ startLevel: 0, capLevelToPlayerSize: true, maxBufferLength: 8 });
        hls.loadSource(clip.url);
        hls.attachMedia(v);
        hls.on(Hls.Events.MANIFEST_PARSED, start);
        destroy = () => hls.destroy();
      });
    }
    return () => {
      cancelled = true;
      destroy?.();
    };
  }, [clip.url]);
  return (
    <video
      ref={ref}
      muted
      loop
      playsInline
      disablePictureInPicture
      preload="metadata"
      tabIndex={-1}
      {...(clip.poster ? { poster: clip.poster } : {})}
      className={cn("aspect-[9/16] shrink-0 rounded-2xl bg-foreground object-cover", className)}
    />
  );
}

/** Carrossel no lugar do vídeo: clipes pequenos lado a lado, todos tocando mudos. */
export function ClipCarousel({ clips }: { clips: CarouselClip[] }) {
  return (
    <div
      className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 [scrollbar-width:none] justify-center-safe"
      role="group"
      aria-label="Exemplos de gravações"
    >
      {clips.map((c) => (
        <MutedClip key={c.id} clip={c} className="w-[38vw] max-w-44 snap-center shadow-soft" />
      ))}
    </div>
  );
}

/** Faixa pequena e opaca acima do título inicial, sem sobrepor o texto. */
export function ClipIntro({ clips }: { clips: CarouselClip[] }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);
  if (clips.length === 0) return null;
  // Um conjunto largo o bastante para cobrir a tela, repetido duas vezes para o deslize não ter emenda.
  const set = Array.from({ length: Math.max(clips.length, 6) }, (_, i) => clips[i % clips.length]).filter((c): c is CarouselClip => !!c);
  return (
    <div role="group" aria-label="Vídeos de exemplo da página inicial" className="mb-6 w-full">
      <div className="overflow-hidden rounded-xl">
      <div aria-hidden="true" className="clip-marquee flex w-max" style={{ animationPlayState: playing ? "running" : "paused" }}>
        {[...set, ...set].map((c, i) => (
          <MutedClip key={`${c.id}-${i}`} clip={c} paused={!playing} className="mr-2 w-16 rounded-lg sm:w-20" />
        ))}
      </div>
      </div>
      <Button variant="ghost" size="sm" className="mt-2 text-xs" onClick={() => setPlaying((p) => !p)}>
        {playing ? <Pause className="size-3" /> : <Play className="size-3" />}
        {playing ? "Pausar vídeos" : "Reproduzir vídeos"}
      </Button>
    </div>
  );
}
