// Transcodificação HLS com FFmpeg. Usado pelo worker separado (PM2) na VPS e,
// na prévia de desenvolvimento, chamado em segundo plano pelo próprio app.
import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import { pickRenditions } from "./renditions.mjs";

function run(cmd, args, onLine) {
  return new Promise((resolve, reject) => {
    const useNice = process.platform === "linux" && process.env.FFMPEG_NICE !== "0" && cmd === "ffmpeg";
    const child = useNice ? spawn("nice", ["-n", "10", cmd, ...args]) : spawn(cmd, args);
    let out = "";
    let err = "";
    child.stdout.on("data", (d) => {
      const text = d.toString();
      if (onLine) text.split("\n").forEach(onLine);
      else out += text;
    });
    child.stderr.on("data", (d) => {
      err = (err + d.toString()).slice(-4000);
    });
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? resolve(out) : reject(new Error(err.trim().split("\n").slice(-3).join(" | ") || `${cmd} saiu com código ${code}`))));
  });
}

async function probe(file) {
  const json = JSON.parse(await run("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file]));
  const video = (json.streams ?? []).find((s) => s.codec_type === "video" && s.disposition?.attached_pic !== 1);
  if (!video) throw new Error("O arquivo enviado não contém um vídeo válido.");
  const audio = (json.streams ?? []).some((s) => s.codec_type === "audio");
  let width = Number(video.width);
  let height = Number(video.height);
  const rotation = Math.abs(Number(video.tags?.rotate ?? video.side_data_list?.find((s) => s.rotation !== undefined)?.rotation ?? 0));
  if (rotation === 90 || rotation === 270) [width, height] = [height, width];
  const duration = Number(json.format?.duration ?? video.duration ?? 0);
  if (!width || !height || !duration) throw new Error("Não foi possível ler as características do vídeo.");
  return { width, height, duration, audio };
}

/** Processa um job já reservado. */
export async function processJob(query, storageRoot, job) {
  const [video] = await query("SELECT id, storage_path FROM videos WHERE id = $1", [job.video_id]);
  if (!video?.storage_path) throw new Error("Vídeo não encontrado.");
  const src = path.join(storageRoot, video.storage_path);
  const base = path.join("videos", video.id);
  const hlsDir = path.join(storageRoot, base, "hls");
  const thumbDir = path.join(storageRoot, base, "thumbnails");

  await query("UPDATE videos SET status = 'processing', processing_progress = 0, error_message = NULL, updated_at = now() WHERE id = $1", [video.id]);
  const info = await probe(src);
  const renditions = pickRenditions(info.width, info.height);
  await fs.rm(hlsDir, { recursive: true, force: true });
  await fs.mkdir(thumbDir, { recursive: true });

  const threads = String(Math.max(1, Number(process.env.FFMPEG_THREADS ?? 2)));
  let lastUpdate = 0;
  for (let i = 0; i < renditions.length; i++) {
    const r = renditions[i];
    const dir = path.join(hlsDir, r.name);
    await fs.mkdir(dir, { recursive: true });
    const args = [
      "-y", "-i", src, "-map", "0:v:0", ...(info.audio ? ["-map", "0:a:0"] : []),
      "-vf", r.filter, "-c:v", "libx264", "-profile:v", "main", "-preset", process.env.FFMPEG_PRESET ?? "veryfast",
      "-crf", "23", "-maxrate", `${r.videoKbps}k`, "-bufsize", `${r.videoKbps * 2}k`, "-pix_fmt", "yuv420p",
      "-force_key_frames", "expr:gte(t,n_forced*4)", "-sc_threshold", "0",
      ...(info.audio ? ["-c:a", "aac", "-b:a", `${r.audioKbps}k`, "-ac", "2", "-ar", "44100"] : []),
      "-threads", threads, "-hls_time", "4", "-hls_playlist_type", "vod",
      "-hls_segment_filename", path.join(dir, "seg_%04d.ts"), "-progress", "pipe:1", "-nostats",
      path.join(dir, "index.m3u8"),
    ];
    await run("ffmpeg", args, (line) => {
      const m = /^out_time_(?:us|ms)=(\d+)/.exec(line);
      if (!m) return;
      const frac = Math.min(1, Number(m[1]) / 1e6 / info.duration);
      const pct = Math.min(99, Math.round(((i + frac) / renditions.length) * 100));
      if (Date.now() - lastUpdate > 2000) {
        lastUpdate = Date.now();
        query("UPDATE videos SET processing_progress = $2, updated_at = now() WHERE id = $1", [video.id, pct]).catch(() => {});
      }
    });
  }

  const master = ["#EXTM3U", "#EXT-X-VERSION:3"];
  for (const r of renditions) {
    master.push(`#EXT-X-STREAM-INF:BANDWIDTH=${Math.round((r.videoKbps + r.audioKbps) * 1100)},RESOLUTION=${r.width}x${r.height},NAME="${r.name}"`);
    master.push(`${r.name}/index.m3u8`);
  }
  await fs.writeFile(path.join(hlsDir, "master.m3u8"), master.join("\n") + "\n");

  await run("ffmpeg", ["-y", "-ss", String(Math.min(1, info.duration / 2)), "-i", src, "-frames:v", "1", "-vf", "scale='min(1280,iw)':-2", "-q:v", "3", path.join(thumbDir, "cover.jpg")]);

  await query("DELETE FROM video_variants WHERE video_id = $1", [video.id]);
  for (const r of renditions) {
    await query(
      "INSERT INTO video_variants (video_id, resolution, width, height, bitrate, playlist_path) VALUES ($1, $2, $3, $4, $5, $6)",
      [video.id, r.name, r.width, r.height, r.videoKbps * 1000, `${base}/hls/${r.name}/index.m3u8`],
    );
  }
  await query(
    `UPDATE videos SET status = 'ready', processing_progress = 100, duration_seconds = $2,
            available_resolutions = $3::jsonb, hls_master_path = $4, thumbnail_path = $5, error_message = NULL, updated_at = now()
      WHERE id = $1`,
    [video.id, info.duration, JSON.stringify(renditions.map((r) => r.name)), `${base}/hls/master.m3u8`, `${base}/thumbnails/cover.jpg`],
  );
}

/** Reserva e processa, um por vez, todos os jobs em fila. Retorna quantos processou. */
export async function runPending(query, storageRoot) {
  let count = 0;
  for (;;) {
    const [job] = await query(
      `UPDATE video_jobs SET status = 'processing', attempts = attempts + 1, started_at = now(), error_message = NULL
        WHERE id = (SELECT id FROM video_jobs WHERE status = 'queued' ORDER BY created_at LIMIT 1 FOR UPDATE SKIP LOCKED)
        RETURNING id, video_id`,
    );
    if (!job) return count;
    count++;
    try {
      await processJob(query, storageRoot, job);
      await query("UPDATE video_jobs SET status = 'completed', completed_at = now() WHERE id = $1", [job.id]);
    } catch (e) {
      const message = (e instanceof Error ? e.message : String(e)).slice(0, 1000);
      console.error("[worker] falha no vídeo", job.video_id, message);
      await query("UPDATE video_jobs SET status = 'failed', completed_at = now(), error_message = $2 WHERE id = $1", [job.id, message]);
      await query("UPDATE videos SET status = 'failed', error_message = $2, updated_at = now() WHERE id = $1", [job.video_id, message]);
    }
  }
}
