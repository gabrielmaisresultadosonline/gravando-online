import { createFileRoute } from "@tanstack/react-router";

// Imagens e PDFs enviados pelo administrador.
export const Route = createFileRoute("/uploads/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { serveFile, uploadsRoot } = await import("@/lib/storage.server");
        return serveFile(uploadsRoot(), params._splat ?? "", "uploads", request, "public, max-age=604800");
      },
    },
  },
});
