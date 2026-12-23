import fs from "node:fs/promises";
import path from "node:path";
import { dbKind, query, queryOne } from "./db.server";
import { storageRoot } from "./storage.server";

export const VIDEO_EXTENSIONS = [".mp4", ".mov", ".m4v", ".mkv", ".webm", ".avi"];

const g = globalThis as { __ggTranscoding?: boolean };

/** Na prévia (sem worker separado), processa a fila em segundo plano. Na VPS o worker do PM2 faz isso. */
export async function kickDevWorker(): Promise<void> {
  if (!import.meta.env.DEV) return;
  if ((await dbKind()) !== "pglite" || g.__ggTranscoding) return;
  g.__ggTranscoding = true;
  void (async () => {
    try {
      const { runPending } = await import("../../worker/transcode.mjs");
      await runPending(query, storageRoot());
    } catch (e) {
      console.error("[videos] falha no processamento", e);
    } finally {
      g.__ggTranscoding = false;
    }
  })();
}

/** Confere os primeiros bytes: só aceita contêineres de vídeo reais. */
export async function looksLikeVideo(abs: string): Promise<boolean> {
  const fh = await fs.open(abs, "r");
  try {
    const buf = Buffer.alloc(12);
    await fh.read(buf, 0, 12, 0);
    const isMp4 = buf.subarray(4, 8).toString("latin1") === "ftyp";
    const isMatroska = buf.readUInt32BE(0) === 0x1a45dfa3;
    const isAvi = buf.subarray(0, 4).toString("latin1") === "RIFF";
    return isMp4 || isMatroska || isAvi;
  } finally {
    await fh.close();
  }
}

export async function removeVideoFiles(id: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return;
  await fs.rm(path.join(storageRoot(), "videos", id), { recursive: true, force: true });
}

export interface PlayableVideo {
  kind: "hls" | "file" | "embed";
  url: string;
  poster: string | null;
}

/** Resolve o vídeo de uma página: biblioteca própria (HLS) ou endereço externo. */
export async function resolveVideo(videoId: string | null | undefined, externalUrl: string | null | undefined, coverUrl?: string | null): Promise<PlayableVideo | null> {
  if (videoId) {
    const v = await queryOne<{ id: string; status: string; thumbnail_path: string | null }>(
      "SELECT id, status, thumbnail_path FROM videos WHERE id = $1",
      [videoId],
    );
    if (v && v.status === "ready") {
      return {
        kind: "hls",
        url: `/media/${v.id}/hls/master.m3u8`,
        poster: coverUrl || (v.thumbnail_path ? `/media/${v.id}/thumbnails/cover.jpg` : null),
      };
    }
  }
  const url = (externalUrl ?? "").trim();
  if (!url) return null;
  const yt = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  if (yt) return { kind: "embed", url: `https://www.youtube.com/embed/${yt[1]}?autoplay=1&rel=0`, poster: coverUrl || null };
  const vimeo = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url);
  if (vimeo) return { kind: "embed", url: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1`, poster: coverUrl || null };
  if (/\.m3u8(\?|$)/.test(url)) return { kind: "hls", url, poster: coverUrl || null };
  return { kind: "file", url, poster: coverUrl || null };
}

export interface BeginUpload {
  title: string;
  filename: string;
  size: number;
  visibility: "public" | "members";
  replaceId?: string | undefined;
  maxUploadMb: number;
}

export async function beginUpload(input: BeginUpload): Promise<{ id: string } | { error: string }> {
  const ext = path.extname(input.filename).toLowerCase();
  if (!VIDEO_EXTENSIONS.includes(ext)) return { error: "Formato não aceito. Envie MP4, MOV, M4V, MKV, WEBM ou AVI." };
  if (input.size <= 0) return { error: "Arquivo vazio." };
  if (input.size > input.maxUploadMb * 1024 * 1024) return { error: `O arquivo passa do limite de ${input.maxUploadMb} MB.` };
  const busy = await queryOne<{ n: number }>(
    "SELECT count(*)::int AS n FROM videos WHERE status = 'uploading' AND updated_at > now() - interval '10 minutes'",
  );
  if ((busy?.n ?? 0) >= 2) return { error: "Já existem 2 envios em andamento. Aguarde terminar." };

  const internal = `${crypto.randomUUID().replace(/-/g, "")}${ext}`;
  let id: string;
  if (input.replaceId) {
    const exists = await queryOne<{ id: string }>("SELECT id FROM videos WHERE id = $1", [input.replaceId]);
    if (!exists) return { error: "Vídeo não encontrado." };
    id = exists.id;
    await removeVideoFiles(id);
    await query("DELETE FROM video_variants WHERE video_id = $1", [id]);
    await query("DELETE FROM video_jobs WHERE video_id = $1", [id]);
    await query(
      `UPDATE videos SET original_filename = $2, original_size_bytes = $3, storage_path = $4, status = 'uploading',
              processing_progress = 0, available_resolutions = '[]'::jsonb, hls_master_path = NULL, thumbnail_path = NULL,
              duration_seconds = NULL, error_message = NULL, updated_at = now() WHERE id = $1`,
      [id, input.filename.slice(0, 200), input.size, `videos/${id}/original/${internal}`],
    );
  } else {
    const row = await queryOne<{ id: string }>(
      `INSERT INTO videos (title, original_filename, original_size_bytes, visibility, status)
       VALUES ($1, $2, $3, $4, 'uploading') RETURNING id`,
      [input.title, input.filename.slice(0, 200), input.size, input.visibility],
    );
    if (!row) return { error: "Não foi possível registrar o vídeo." };
    id = row.id;
    await query("UPDATE videos SET storage_path = $2 WHERE id = $1", [id, `videos/${id}/original/${internal}`]);
  }
  const dir = path.join(storageRoot(), "videos", id, "original");
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, internal), "");
  return { id };
}

export async function appendChunk(id: string, offset: number, chunk: Uint8Array): Promise<{ received: number } | { error: string }> {
  const v = await queryOne<{ storage_path: string | null; status: string; original_size_bytes: number }>(
    "SELECT storage_path, status, original_size_bytes FROM videos WHERE id = $1",
    [id],
  );
  if (!v?.storage_path || v.status !== "uploading") return { error: "Envio não encontrado." };
  const abs = path.join(storageRoot(), v.storage_path);
  const current = (await fs.stat(abs)).size;
  if (current !== offset) return { error: `Posição inesperada (esperado ${current}).` };
  if (current + chunk.byteLength > Number(v.original_size_bytes)) return { error: "Arquivo maior que o informado." };
  await fs.appendFile(abs, chunk);
  await query("UPDATE videos SET updated_at = now() WHERE id = $1", [id]);
  return { received: current + chunk.byteLength };
}

export async function finishUpload(id: string): Promise<{ ok: true } | { error: string }> {
  const v = await queryOne<{ storage_path: string | null; status: string; original_size_bytes: number }>(
    "SELECT storage_path, status, original_size_bytes FROM videos WHERE id = $1",
    [id],
  );
  if (!v?.storage_path || v.status !== "uploading") return { error: "Envio não encontrado." };
  const abs = path.join(storageRoot(), v.storage_path);
  const size = (await fs.stat(abs)).size;
  if (size !== Number(v.original_size_bytes)) return { error: "O envio não foi concluído. Tente novamente." };
  if (!(await looksLikeVideo(abs))) {
    await removeVideoFiles(id);
    await query("UPDATE videos SET status = 'failed', error_message = 'O arquivo enviado não é um vídeo válido.', updated_at = now() WHERE id = $1", [id]);
    return { error: "O arquivo enviado não é um vídeo válido." };
  }
  await enqueue(id);
  return { ok: true };
}

export async function enqueue(id: string): Promise<void> {
  await query("UPDATE videos SET status = 'queued', processing_progress = 0, error_message = NULL, updated_at = now() WHERE id = $1", [id]);
  await query("INSERT INTO video_jobs (video_id) VALUES ($1)", [id]);
  await kickDevWorker();
}
