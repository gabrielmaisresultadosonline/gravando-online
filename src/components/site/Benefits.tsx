import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export const BENEFITS = [
  "Aprenda mesmo começando do zero.",
  "Utilize seu próprio celular.",
  "Conheça plataformas nacionais e internacionais.",
  "Aprenda a executar e enviar as tarefas.",
  "Entenda como funcionam os pagamentos.",
  "Tenha um passo a passo organizado.",
];

export function Benefits() {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {BENEFITS.map((b) => (
        <li key={b} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 rounded-2xl border border-border bg-background px-5 py-4">
          <span className="flex size-7 items-center justify-center rounded-full bg-primary text-primary-foreground">
            <Check className="size-4" strokeWidth={3} />
          </span>
          <span className="pt-0.5 font-semibold text-foreground">{b}</span>
        </li>
      ))}
    </ul>
  );
}

export function VideoPlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn("flex aspect-video w-full items-center justify-center rounded-3xl border border-dashed border-input bg-cream px-6 text-center text-muted-foreground", className)}>
      O vídeo de apresentação será exibido aqui assim que for enviado pelo painel administrativo.
    </div>
  );
}
