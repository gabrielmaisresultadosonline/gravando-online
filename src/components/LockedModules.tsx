import { Lock } from "lucide-react";
import { LOCKED_LABEL, LOCKED_MODULES } from "@/lib/types";

/** Módulos sempre trancados: o prazo conta da compra e se renova, e não há conteúdo dentro. */
export function LockedModules() {
  return (
    <>
      {LOCKED_MODULES.map((title) => (
        <div
          key={title}
          aria-disabled="true"
          className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-2xl border border-dashed border-input bg-cream p-5"
        >
          <span className="flex size-11 items-center justify-center rounded-xl bg-background text-muted-foreground">
            <Lock className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block font-bold">{title}</span>
            <span className="block text-sm font-semibold text-muted-foreground">{LOCKED_LABEL}</span>
          </span>
        </div>
      ))}
    </>
  );
}
