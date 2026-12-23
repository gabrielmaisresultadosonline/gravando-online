import type { ReactNode } from "react";
import { Brand } from "./Brand";

export function AuthShell({ title, subtitle, children, wide }: { title: string; subtitle?: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col items-center bg-cream px-4 py-8 sm:py-12">
      <Brand />
      <main className={`mt-8 w-full ${wide ? "max-w-xl" : "max-w-md"} rounded-3xl border border-border bg-background p-6 shadow-soft sm:p-9`}>
        <h1 className="text-2xl font-extrabold text-balance sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-2 text-muted-foreground">{subtitle}</p>}
        <div className="mt-6">{children}</div>
      </main>
    </div>
  );
}

export function FormError({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
      {message}
    </p>
  );
}

export const fieldClass = "h-12 rounded-xl text-base";
