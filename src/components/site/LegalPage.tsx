import type { ReactNode } from "react";
import { Brand, SiteFooter } from "./Brand";

export function LegalPage({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto w-full max-w-3xl px-5 py-5">
        <Brand />
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pt-6 pb-16">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
        <div className="mt-6 space-y-4 leading-relaxed text-foreground/90 [&_h2]:mt-8 [&_h2]:text-xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">
          {children}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

export function legalHead(title: string, description: string) {
  return {
    meta: [
      { title: `${title} — GRAVE & GANHE` },
      { name: "description", content: description },
      { property: "og:title", content: `${title} — GRAVE & GANHE` },
      { property: "og:description", content: description },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
