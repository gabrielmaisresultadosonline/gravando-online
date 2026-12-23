import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Eye, RefreshCw, Replace, Trash2, UploadCloud, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Empty, Loading, PageHeader, Panel, StatusBadge } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { VideoPlayer } from "@/components/VideoPlayer";
import { completeVideoUpload, deleteVideo, listVideos, retryVideo, setHomeVsl, startVideoUpload, updateVideo } from "@/lib/admin.functions";
import { formatDate } from "@/lib/types";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/videos")({ component: Videos });

const CHUNK = 8 * 1024 * 1024;
const STATUS: Record<string, string> = {
  uploading: "Enviando",
  uploaded: "Arquivo recebido",
  queued: "Aguardando processamento",
  processing: "Convertendo",
  ready: "Pronto",
  failed: "Erro",
};

function size(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}
function duration(s: number | null): string {
  if (!s) return "—";
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

interface UploadState {
  name: string;
  total: number;
  sent: number;
  speed: number;
}

function Videos() {
  const qc = useQueryClient();
  const list = useServerFn(listVideos);
  const start = useServerFn(startVideoUpload);
  const complete = useServerFn(completeVideoUpload);
  const remove = useServerFn(deleteVideo);
  const retry = useServerFn(retryVideo);
  const update = useServerFn(updateVideo);
  const setVsl = useServerFn(setHomeVsl);
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const replaceId = useRef<string | undefined>(undefined);
  const [upload, setUpload] = useState<UploadState | null>(null);
  const [dragging, setDragging] = useState(false);
  const [preview, setPreview] = useState<{ id: string; title: string } | null>(null);

  const { data } = useQuery({
    queryKey: ["admin-videos"],
    queryFn: () => list(),
    refetchInterval: (q) => (q.state.data?.videos.some((v) => ["queued", "processing", "uploaded"].includes(v.status)) ? 3000 : false),
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-videos"] });

  const send = async (file: File) => {
    if (upload) return void toast.error("Aguarde o envio atual terminar.");
    const controller = new AbortController();
    abort.current = controller;
    const replacing = replaceId.current;
    replaceId.current = undefined;
    try {
      const begun = await start({
        data: {
          title: file.name.replace(/\.[^.]+$/, "").slice(0, 200) || "Vídeo",
          filename: file.name,
          size: file.size,
          visibility: "public",
          ...(replacing ? { replaceId: replacing } : {}),
        },
      });
      if ("error" in begun) return void toast.error(begun.error);
      setUpload({ name: file.name, total: file.size, sent: 0, speed: 0 });
      const t0 = Date.now();
      let offset = 0;
      while (offset < file.size) {
        const res = await fetch(`/api/admin/video-chunk?id=${begun.id}&offset=${offset}`, {
          method: "POST",
          body: file.slice(offset, offset + CHUNK),
          headers: { "content-type": "application/octet-stream" },
          credentials: "include",
          signal: controller.signal,
        });
        const json = (await res.json()) as { received?: number; error?: string };
        if (!res.ok || json.received === undefined) throw new Error(json.error ?? "Falha no envio.");
        offset = json.received;
        setUpload({ name: file.name, total: file.size, sent: offset, speed: offset / Math.max(0.5, (Date.now() - t0) / 1000) });
      }
      const done = await complete({ data: { id: begun.id } });
      if ("error" in done) toast.error(done.error);
      else toast.success("Vídeo enviado. A conversão começa automaticamente.");
    } catch (e) {
      if (controller.signal.aborted) toast.message("Envio cancelado.");
      else toast.error(e instanceof Error ? e.message : "Falha no envio.");
    } finally {
      setUpload(null);
      abort.current = null;
      void refresh();
    }
  };

  const removeM = useMutation({ mutationFn: (id: string) => remove({ data: { id } }), onSuccess: () => { toast.success("Vídeo excluído."); void refresh(); } });
  const retryM = useMutation({
    mutationFn: (id: string) => retry({ data: { id } }),
    onSuccess: (r) => { if (!r.ok) toast.error(r.error); void refresh(); },
  });
  const visibilityM = useMutation({
    mutationFn: (v: { id: string; title: string; visibility: "public" | "members"; inCarousel: boolean }) => update({ data: v }),
    onSuccess: () => void refresh(),
  });
  const vslM = useMutation({
    mutationFn: (v: { id: string; enabled: boolean }) => setVsl({ data: v }),
    onSuccess: async (r, v) => {
      if (!r.ok) return void toast.error(r.error);
      await Promise.all([refresh(), qc.invalidateQueries({ queryKey: ["admin-site"] }), qc.invalidateQueries({ queryKey: ["home"] })]);
      toast.success(v.enabled ? "Vídeo VSL ativado na página inicial." : "Vídeo VSL desativado na página inicial.");
    },
    onError: () => toast.error("Não foi possível salvar a VSL. Tente novamente."),
  });

  return (
    <>
      <PageHeader title="VSL e vídeos" description="Envie os vídeos pelo computador. O sistema converte para 360p, 480p, 720p e 1080p (sem aumentar a resolução do original) e entrega por streaming adaptativo." />
      <input
        ref={input}
        type="file"
        accept="video/*,.mp4,.mov,.m4v,.mkv,.webm,.avi"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void send(f);
        }}
      />
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          const f = e.dataTransfer.files[0];
          if (f) void send(f);
        }}
        className={cn("mb-6 rounded-2xl border-2 border-dashed bg-background p-8 text-center transition-colors", dragging ? "border-primary bg-primary-soft" : "border-input")}
      >
        {upload ? (
          <div className="mx-auto max-w-lg space-y-3">
            <p className="truncate font-semibold">{upload.name}</p>
            <Progress value={(upload.sent / upload.total) * 100} className="h-3" />
            <p className="text-sm text-muted-foreground tabular-nums">
              {Math.round((upload.sent / upload.total) * 100)}% · {size(upload.sent)} de {size(upload.total)} · {size(upload.speed)}/s
            </p>
            <Button variant="outline" onClick={() => abort.current?.abort()}><X /> Cancelar envio</Button>
          </div>
        ) : (
          <>
            <UploadCloud className="mx-auto size-10 text-primary" />
            <p className="mt-3 font-semibold">Arraste um vídeo para cá</p>
            <p className="text-sm text-muted-foreground">MP4, MOV, M4V, MKV, WEBM ou AVI · até {data ? size(data.maxUploadMb * 1024 * 1024) : "…"}</p>
            <Button className="mt-4" onClick={() => { replaceId.current = undefined; input.current?.click(); }}>Selecionar arquivo</Button>
          </>
        )}
      </div>

      {!data ? (
        <Loading />
      ) : data.videos.length === 0 ? (
        <Empty>Nenhum vídeo enviado ainda.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.videos.map((v) => (
            <Panel key={v.id}>
              <div className="grid grid-cols-[7rem_minmax(0,1fr)] gap-4">
                <div className="aspect-video overflow-hidden rounded-xl bg-cream">
                  {v.thumbnail_path && v.status === "ready" && <img src={`/media/${v.id}/thumbnails/cover.jpg`} alt="" loading="lazy" className="size-full object-cover" />}
                </div>
                <div className="min-w-0 space-y-1 text-sm">
                  <p className="truncate font-bold">{v.title}</p>
                  <StatusBadge status={v.status} label={STATUS[v.status] ?? v.status} />
                  <p className="text-muted-foreground">
                    {size(v.original_size_bytes)} · {duration(v.duration_seconds)} · {formatDate(v.created_at)}
                  </p>
                  <p className="text-muted-foreground">Qualidades: {v.available_resolutions.length ? v.available_resolutions.join(", ") : "—"}</p>
                  <p className="truncate text-xs text-muted-foreground">ID: {v.id}</p>
                </div>
              </div>
              {(v.status === "processing" || v.status === "queued") && (
                <div className="mt-4">
                  <Progress value={v.processing_progress} className="h-2" />
                  <p className="mt-1 text-xs text-muted-foreground tabular-nums">Conversão: {v.processing_progress}%</p>
                </div>
              )}
              {v.status === "failed" && <p className="mt-3 rounded-xl bg-destructive/10 px-3 py-2 text-sm text-destructive">{v.error_message ?? "Erro no processamento."}</p>}
              <p className="mt-3 text-sm">
                <span className="font-semibold">Em uso: </span>
                {v.usedIn.length ? v.usedIn.join(", ") : "nenhuma página"}
              </p>
              <label className="mt-3 flex items-center gap-3 text-sm font-semibold">
                <Switch
                  aria-label={`Página inicial: vídeo VSL ativado — ${v.title}`}
                  checked={v.homeVslActive}
                  disabled={vslM.isPending || (!v.homeVslActive && (v.status !== "ready" || v.visibility !== "public"))}
                  onCheckedChange={(enabled) => vslM.mutate({ id: v.id, enabled })}
                />
                Página inicial: vídeo VSL ativado
              </label>
              <p className="mt-1 text-xs text-muted-foreground">Escolha um vídeo pronto e público. Ao ativar outro, ele substitui apenas a VSL principal, sem alterar o carrossel.</p>
              <label className="mt-3 flex items-center gap-3 text-sm font-semibold">
                <Switch
                  checked={v.in_carousel}
                  disabled={v.visibility !== "public"}
                  onCheckedChange={(c) => visibilityM.mutate({ id: v.id, title: v.title, visibility: v.visibility as "public" | "members", inCarousel: c })}
                />
                Mostrar no carrossel da página inicial (mudo)
              </label>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Select value={v.visibility} onValueChange={(vis) => visibilityM.mutate({ id: v.id, title: v.title, visibility: vis as "public" | "members", inCarousel: v.in_carousel })}>
                  <SelectTrigger className="w-44" aria-label="Quem pode assistir"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="public">Público (páginas)</SelectItem>
                    <SelectItem value="members">Somente alunos</SelectItem>
                  </SelectContent>
                </Select>
                {v.status === "ready" && <Button variant="outline" onClick={() => setPreview({ id: v.id, title: v.title })}><Eye /> Assistir</Button>}
                {v.status === "failed" && <Button variant="outline" onClick={() => retryM.mutate(v.id)}><RefreshCw /> Tentar novamente</Button>}
                <Button variant="outline" disabled={!!upload} onClick={() => { replaceId.current = v.id; input.current?.click(); }}><Replace /> Substituir</Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Excluir vídeo"
                  onClick={() => {
                    if (window.confirm(`Excluir o vídeo "${v.title}"? As páginas que usam este vídeo ficarão sem vídeo.`)) removeM.mutate(v.id);
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            </Panel>
          ))}
        </div>
      )}
      {preview && (
        <Dialog open onOpenChange={(o) => !o && setPreview(null)}>
          <DialogContent className="max-w-3xl">
            <DialogHeader>
              <DialogTitle>{preview.title}</DialogTitle>
              <DialogDescription>Pré-visualização com qualidade automática.</DialogDescription>
            </DialogHeader>
            <VideoPlayer video={{ kind: "hls", url: `/media/${preview.id}/hls/master.m3u8`, poster: `/media/${preview.id}/thumbnails/cover.jpg` }} />
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
