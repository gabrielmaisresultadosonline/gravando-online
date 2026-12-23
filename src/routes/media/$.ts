import { createFileRoute } from "@tanstack/react-router";

// Streaming HLS e miniaturas. O arquivo original nunca é entregue.
// Vídeos marcados como "somente alunos" exigem login com acesso liberado.
export const Route = createFileRoute("/media/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const rel = params._splat ?? "";
        const match = /^([0-9a-f-]{36})\/((?:hls|thumbnails)\/[A-Za-z0-9._/-]+)$/.exec(rel);
        if (!match || !match[1] || !match[2]) return new Response("Não encontrado", { status: 404 });
        const { queryOne } = await import("@/lib/db.server");
        const video = await queryOne<{ visibility: string }>("SELECT visibility FROM videos WHERE id = $1 AND status = 'ready'", [match[1]]);
        if (!video) return new Response("Não encontrado", { status: 404 });
        const isMembers = video.visibility === "members";
        if (isMembers) {
          const { currentUser } = await import("@/lib/auth.server");
          const user = await currentUser();
          if (!user || (user.role !== "admin" && user.status !== "active")) return new Response("Não autorizado", { status: 403 });
        }
        const { serveFile, storageRoot } = await import("@/lib/storage.server");
        const path = await import("node:path");
        const isPlaylist = rel.endsWith(".m3u8");
        const cache = isMembers ? "private, max-age=3600" : isPlaylist ? "public, max-age=60" : "public, max-age=2592000, immutable";
        return serveFile(path.join(storageRoot(), "videos"), rel, "videos", request, cache);
      },
    },
  },
});
