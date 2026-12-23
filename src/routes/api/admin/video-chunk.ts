import { createFileRoute } from "@tanstack/react-router";

// Recebe o vídeo em partes (upload retomável, com progresso e cancelamento no painel).
export const Route = createFileRoute("/api/admin/video-chunk")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireAdmin } = await import("@/lib/auth.server");
        try {
          await requireAdmin();
        } catch {
          return Response.json({ error: "Não autorizado." }, { status: 401 });
        }
        const url = new URL(request.url);
        const id = url.searchParams.get("id") ?? "";
        const offset = Number(url.searchParams.get("offset"));
        if (!/^[0-9a-f-]{36}$/.test(id) || !Number.isInteger(offset) || offset < 0) {
          return Response.json({ error: "Parâmetros inválidos." }, { status: 400 });
        }
        const chunk = new Uint8Array(await request.arrayBuffer());
        if (chunk.byteLength === 0 || chunk.byteLength > 12 * 1024 * 1024) {
          return Response.json({ error: "Parte inválida." }, { status: 400 });
        }
        const { appendChunk } = await import("@/lib/videos.server");
        const result = await appendChunk(id, offset, chunk);
        return Response.json(result, { status: "error" in result ? 409 : 200 });
      },
    },
  },
});
