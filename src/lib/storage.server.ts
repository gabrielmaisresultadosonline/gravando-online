import { createReadStream, existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";

/** Pasta de dados da prévia de edição, fora do código do projeto. Na VPS não é usada. */
export function devDataDir(): string {
  return path.join(existsSync("/persist") ? "/persist" : os.tmpdir(), "grave-ganhe-dev");
}

export function storageRoot(): string {
  return process.env["STORAGE_DIR"] ?? path.join(devDataDir(), "storage");
}
export function uploadsRoot(): string {
  return process.env["UPLOADS_DIR"] ?? path.join(storageRoot(), "uploads");
}

const TYPES: Record<string, string> = {
  ".m3u8": "application/vnd.apple.mpegurl",
  ".ts": "video/mp2t",
  ".mp4": "video/mp4",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".pdf": "application/pdf",
};

export function safeRelative(rel: string): string | null {
  if (!rel || rel.includes("..") || rel.startsWith("/") || !/^[A-Za-z0-9._/-]+$/.test(rel)) return null;
  return rel;
}

/**
 * Entrega um arquivo do disco. Na VPS, com MEDIA_ACCEL_PREFIX definido, o Nginx entrega o
 * arquivo (X-Accel-Redirect) depois que o app autorizou; sem ele, o próprio app transmite.
 */
export async function serveFile(root: string, rel: string, accelBase: string, request: Request, cacheControl: string): Promise<Response> {
  const clean = safeRelative(rel);
  if (!clean) return new Response("Não encontrado", { status: 404 });
  const type = TYPES[path.extname(clean).toLowerCase()];
  if (!type) return new Response("Não encontrado", { status: 404 });
  const headers: Record<string, string> = {
    "content-type": type,
    "cache-control": cacheControl,
    "x-content-type-options": "nosniff",
  };
  const accel = process.env["MEDIA_ACCEL_PREFIX"];
  if (accel) {
    return new Response(null, { status: 200, headers: { ...headers, "x-accel-redirect": `${accel}/${accelBase}/${clean}` } });
  }
  const abs = path.join(root, clean);
  let size: number;
  try {
    const stat = await fs.stat(abs);
    if (!stat.isFile()) throw new Error("not file");
    size = stat.size;
  } catch {
    return new Response("Não encontrado", { status: 404 });
  }
  headers["accept-ranges"] = "bytes";
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    return new Response(Readable.toWeb(createReadStream(abs, { start, end })) as unknown as ReadableStream, {
      status: 206,
      headers: { ...headers, "content-range": `bytes ${start}-${end}/${size}`, "content-length": String(end - start + 1) },
    });
  }
  return new Response(Readable.toWeb(createReadStream(abs)) as unknown as ReadableStream, {
    status: 200,
    headers: { ...headers, "content-length": String(size) },
  });
}
