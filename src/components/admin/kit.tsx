import { useMutation } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, Loader2, Upload } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export function PageHeader({ title, description, children }: { title: string; description?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Panel({ title, children, className, actions }: { title?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={cn("rounded-2xl border border-border bg-background p-5 sm:p-6", className)}>
      {(title || actions) && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          {title && <h2 className="text-lg font-bold">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: string; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <Label {...(htmlFor ? { htmlFor } : {})}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function Loading() {
  return (
    <div className="flex justify-center py-16" role="status" aria-label="Carregando">
      <Loader2 className="size-8 animate-spin text-primary" />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-input bg-background px-5 py-10 text-center text-muted-foreground">{children}</p>;
}

const TONES: Record<string, string> = {
  paid: "bg-primary-soft text-accent-foreground",
  active: "bg-primary-soft text-accent-foreground",
  ready: "bg-primary-soft text-accent-foreground",
  sent: "bg-primary-soft text-accent-foreground",
  processed: "bg-primary-soft text-accent-foreground",
  pending: "bg-warning/20 text-foreground",
  queued: "bg-warning/20 text-foreground",
  processing: "bg-warning/20 text-foreground",
  uploading: "bg-warning/20 text-foreground",
  uploaded: "bg-warning/20 text-foreground",
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span className={cn("inline-block rounded-full px-2.5 py-1 text-xs font-bold whitespace-nowrap", TONES[status] ?? "bg-destructive/10 text-destructive")}>
      {label ?? status}
    </span>
  );
}

export function Pager({ page, total, pageSize, onPage }: { page: number; total: number; pageSize: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <div className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground">
      <span>
        {total} {total === 1 ? "registro" : "registros"}
      </span>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="icon" disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Página anterior">
          <ChevronLeft />
        </Button>
        <span className="tabular-nums">
          {page} / {pages}
        </span>
        <Button variant="outline" size="icon" disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Próxima página">
          <ChevronRight />
        </Button>
      </div>
    </div>
  );
}

/** Campo de endereço com botão para enviar imagem ou PDF do computador. */
export function UploadInput({ id, value, onChange, accept = "image/*" }: { id?: string; value: string; onChange: (v: string) => void; accept?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const upload = useMutation({
    mutationFn: async (file: File) => {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body, credentials: "include" });
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "Falha no envio.");
      return json.url;
    },
    onSuccess: (url) => onChange(url),
    onError: (e) => toast.error(e.message),
  });
  return (
    <div className="flex gap-2">
      <Input {...(id ? { id } : {})} value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://… ou envie um arquivo" />
      <input
        ref={input}
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) upload.mutate(f);
          e.target.value = "";
        }}
      />
      <Button type="button" variant="outline" disabled={upload.isPending} onClick={() => input.current?.click()}>
        {upload.isPending ? <Loader2 className="animate-spin" /> : <Upload />} Enviar
      </Button>
    </div>
  );
}

export function todayISO(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
}

export function downloadCsv(filename: string, rows: (string | number | null)[][]): void {
  const csv = rows.map((r) => r.map((c) => `"${String(c ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
