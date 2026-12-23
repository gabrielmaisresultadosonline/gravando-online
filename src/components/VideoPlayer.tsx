import type Hls from "hls.js";
import { Loader2, Maximize, Pause, Play, Settings, Volume2, VolumeX } from "lucide-react";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { PlayableVideo } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface VideoPlayerHandle {
  /** Deve ser chamado dentro do clique do visitante para liberar a reprodução com áudio. */
  play: () => void;
}

interface Props {
  video: PlayableVideo;
  showControls?: boolean;
  onFirstPlay?: () => void;
  /** false: o vídeo toca só dentro da página, sem botão de tela cheia. */
  allowFullscreen?: boolean;
  className?: string;
}

interface Level {
  index: number;
  label: string;
}

const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

function fmt(t: number): string {
  if (!Number.isFinite(t)) return "0:00";
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const VideoPlayer = forwardRef<VideoPlayerHandle, Props>(function VideoPlayer(
  { video, showControls = true, onFirstPlay, allowFullscreen = true, className },
  ref,
) {
  const wrap = useRef<HTMLDivElement>(null);
  const el = useRef<HTMLVideoElement>(null);
  const hls = useRef<Hls | null>(null);
  const started = useRef(false);
  const [embedOn, setEmbedOn] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [levels, setLevels] = useState<Level[]>([]);
  const [level, setLevel] = useState(-1);
  const [speed, setSpeed] = useState(1);
  const [menu, setMenu] = useState(false);

  // Carrega o HLS.js só no navegador e só quando necessário (Safari toca HLS nativamente).
  useEffect(() => {
    const v = el.current;
    if (!v || video.kind === "embed") return;
    if (video.kind === "file" || v.canPlayType("application/vnd.apple.mpegurl")) {
      v.src = video.url;
      return;
    }
    let cancelled = false;
    void import("hls.js").then(({ default: HlsCtor }) => {
      if (cancelled || !HlsCtor.isSupported()) return;
      // autoStartLoad: false — nada é baixado antes do clique; startLevel -1 = qualidade automática (ABR).
      const h = new HlsCtor({ autoStartLoad: false, startLevel: -1, capLevelToPlayerSize: true, maxBufferLength: 30 });
      hls.current = h;
      h.loadSource(video.url);
      h.attachMedia(v);
      h.on(HlsCtor.Events.MANIFEST_PARSED, (_e, data) => {
        setLevels(data.levels.map((l, index) => ({ index, label: `${Math.min(l.width, l.height) || l.height}p` })));
        if (started.current) h.startLoad();
      });
      h.on(HlsCtor.Events.ERROR, (_e, data) => {
        if (!data.fatal) return;
        if (data.type === HlsCtor.ErrorTypes.NETWORK_ERROR) h.startLoad();
        else if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR) h.recoverMediaError();
        else setError(true);
      });
    });
    return () => {
      cancelled = true;
      hls.current?.destroy();
      hls.current = null;
    };
  }, [video.kind, video.url]);

  const play = useCallback(() => {
    if (video.kind === "embed") {
      setEmbedOn(true);
      if (!started.current) onFirstPlay?.();
      started.current = true;
      return;
    }
    const v = el.current;
    if (!v) return;
    if (!started.current) {
      started.current = true;
      hls.current?.startLoad();
      onFirstPlay?.();
    }
    setError(false);
    void v.play().catch(() => {
      // Se o navegador bloquear o áudio, inicia sem som e mostra o botão de som.
      v.muted = true;
      setMuted(true);
      void v.play().catch(() => undefined);
    });
  }, [video.kind, onFirstPlay]);

  useImperativeHandle(ref, () => ({ play }), [play]);

  const toggle = () => {
    const v = el.current;
    if (!v) return;
    if (v.paused) play();
    else v.pause();
  };

  const pickLevel = (index: number) => {
    setLevel(index);
    if (hls.current) hls.current.currentLevel = index;
    setMenu(false);
  };

  if (video.kind === "embed") {
    return (
      <div className={cn("relative aspect-video w-full overflow-hidden rounded-3xl bg-foreground shadow-soft", className)}>
        {embedOn ? (
          <iframe
            src={video.url}
            title="Vídeo"
            className="absolute inset-0 size-full"
            allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={play} className="absolute inset-0 flex items-center justify-center" aria-label="Reproduzir vídeo">
            {video.poster && <img src={video.poster} alt="" className="absolute inset-0 size-full object-cover" />}
            <span className="relative flex size-20 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-cta">
              <Play className="size-8 translate-x-0.5 fill-current" />
            </span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={wrap}
      className={cn("group relative aspect-video w-full overflow-hidden rounded-3xl bg-foreground shadow-soft", className)}
    >
      <video
        ref={el}
        className="absolute inset-0 size-full object-contain"
        playsInline
        {...(allowFullscreen ? {} : { disablePictureInPicture: true, controlsList: "nofullscreen" })}
        preload="none"
        {...(video.poster ? { poster: video.poster } : {})}
        onClick={toggle}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onWaiting={() => setWaiting(true)}
        onPlaying={() => setWaiting(false)}
        onCanPlay={() => setWaiting(false)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onVolumeChange={(e) => {
          setMuted(e.currentTarget.muted);
          setVolume(e.currentTarget.volume);
        }}
        onError={() => {
          if (!hls.current) setError(true);
        }}
      />

      {!playing && !waiting && !error && (
        <button type="button" onClick={toggle} className="absolute inset-0 flex items-center justify-center bg-foreground/20" aria-label="Reproduzir vídeo">
          <span className="flex size-20 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-cta transition-transform hover:scale-105">
            <Play className="size-8 translate-x-0.5 fill-current" />
          </span>
        </button>
      )}
      {waiting && !error && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" role="status" aria-label="Carregando vídeo">
          <Loader2 className="size-12 animate-spin text-primary-foreground" />
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-foreground/80 px-6 text-center text-primary-foreground">
          <p className="font-semibold">Não foi possível reproduzir o vídeo.</p>
          <button
            type="button"
            className="rounded-full bg-primary px-6 py-2.5 text-sm font-bold hover:bg-primary-hover"
            onClick={() => {
              setError(false);
              if (hls.current) hls.current.startLoad();
              else el.current?.load();
              play();
            }}
          >
            Tentar novamente
          </button>
        </div>
      )}
      {muted && playing && (
        <button
          type="button"
          onClick={() => {
            if (el.current) el.current.muted = false;
          }}
          className="absolute top-4 left-4 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow-cta"
        >
          <VolumeX className="size-4" /> Toque para ativar o som
        </button>
      )}

      {showControls && started.current && (
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-foreground/85 to-transparent px-3 pt-10 pb-2 text-primary-foreground opacity-100 transition-opacity sm:px-4 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={time}
            aria-label="Progresso do vídeo"
            onChange={(e) => {
              if (el.current) el.current.currentTime = Number(e.target.value);
            }}
            className="h-1.5 w-full cursor-pointer accent-primary"
          />
          <div className="mt-1 flex items-center gap-1 sm:gap-2">
            <button type="button" onClick={toggle} className="rounded-full p-2 hover:bg-background/15" aria-label={playing ? "Pausar" : "Reproduzir"}>
              {playing ? <Pause className="size-5 fill-current" /> : <Play className="size-5 fill-current" />}
            </button>
            <button
              type="button"
              onClick={() => {
                if (el.current) el.current.muted = !el.current.muted;
              }}
              className="rounded-full p-2 hover:bg-background/15"
              aria-label={muted ? "Ativar som" : "Silenciar"}
            >
              {muted || volume === 0 ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              aria-label="Volume"
              onChange={(e) => {
                if (!el.current) return;
                el.current.volume = Number(e.target.value);
                el.current.muted = Number(e.target.value) === 0;
              }}
              className="hidden h-1 w-20 cursor-pointer accent-primary sm:block"
            />
            <span className="ml-1 text-xs font-medium tabular-nums">
              {fmt(time)} / {fmt(duration)}
            </span>
            <div className="relative ml-auto">
              <button type="button" onClick={() => setMenu((m) => !m)} className="rounded-full p-2 hover:bg-background/15" aria-label="Qualidade e velocidade" aria-expanded={menu}>
                <Settings className="size-5" />
              </button>
              {menu && (
                <div className="absolute right-0 bottom-11 w-44 rounded-2xl bg-foreground/95 p-2 text-sm shadow-soft">
                  {levels.length > 0 && (
                    <>
                      <p className="px-2 py-1 text-xs font-bold tracking-wide text-primary-foreground/60 uppercase">Qualidade</p>
                      {[{ index: -1, label: "Automático" }, ...[...levels].reverse()].map((l) => (
                        <button
                          key={l.index}
                          type="button"
                          onClick={() => pickLevel(l.index)}
                          className={cn("block w-full rounded-lg px-2 py-1.5 text-left hover:bg-background/15", level === l.index && "font-bold text-primary")}
                        >
                          {l.label}
                        </button>
                      ))}
                    </>
                  )}
                  <p className="px-2 py-1 text-xs font-bold tracking-wide text-primary-foreground/60 uppercase">Velocidade</p>
                  <div className="flex flex-wrap gap-1 px-1 pb-1">
                    {SPEEDS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          setSpeed(s);
                          if (el.current) el.current.playbackRate = s;
                        }}
                        className={cn("rounded-lg px-2 py-1 hover:bg-background/15", speed === s && "font-bold text-primary")}
                      >
                        {s}x
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
            {allowFullscreen && <button
              type="button"
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else if (wrap.current?.requestFullscreen) void wrap.current.requestFullscreen();
                else (el.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null)?.webkitEnterFullscreen?.();
              }}
              className="rounded-full p-2 hover:bg-background/15"
              aria-label="Tela cheia"
            >
              <Maximize className="size-5" />
            </button>}
          </div>
        </div>
      )}
    </div>
  );
});
