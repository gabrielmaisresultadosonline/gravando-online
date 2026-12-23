import { createFileRoute } from "@tanstack/react-router";

const ALLOWED: Record<string, string[]> = {
  ".jpg": ["ffd8ff"],
  ".jpeg": ["ffd8ff"],
  ".png": ["89504e47"],
  ".gif": ["47494638"],
  ".webp": ["52494646"],
  ".pdf": ["25504446"],
};

// Envio de imagens e PDFs usados nas páginas e aulas.
export const Route = createFileRoute("/api/admin/upload")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { requireAdmin } = await import("@/lib/auth.server");
        try {
          await requireAdmin();
        } catch {
          return Response.json({ error: "Não autorizado." }, { status: 401 });
        }
        const form = await request.formData();
        const file = form.get("file");
        if (!(file instanceof File)) return Response.json({ error: "Arquivo não enviado." }, { status: 400 });
        if (file.size > 25 * 1024 * 1024) return Response.json({ error: "O arquivo passa de 25 MB." }, { status: 400 });
        const ext = (/\.[a-z0-9]+$/i.exec(file.name)?.[0] ?? "").toLowerCase();
        const magic = ALLOWED[ext];
        const bytes = new Uint8Array(await file.arrayBuffer());
        const head = Buffer.from(bytes.subarray(0, 4)).toString("hex");
        if (!magic || !magic.some((m) => head.startsWith(m))) {
          return Response.json({ error: "Envie apenas imagens (JPG, PNG, GIF, WEBP) ou PDF." }, { status: 400 });
        }
        const fs = await import("node:fs/promises");
        const path = await import("node:path");
        const { uploadsRoot } = await import("@/lib/storage.server");
        const name = `${crypto.randomUUID().replace(/-/g, "")}${ext}`;
        await fs.mkdir(uploadsRoot(), { recursive: true });
        await fs.writeFile(path.join(uploadsRoot(), name), bytes);
        return Response.json({ url: `/uploads/${name}` });
      },
    },
  },
});
