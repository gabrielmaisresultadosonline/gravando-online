import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, Circle } from "lucide-react";
import { z } from "zod";
import { LockedModules } from "@/components/LockedModules";
import { courseQuery } from "@/lib/queries";

export const Route = createFileRoute("/painel/curso")({
  validateSearch: z.object({ modulo: z.string().optional() }),
  component: Course,
});

function Course() {
  const { modulo } = Route.useSearch();
  const { data } = useSuspenseQuery(courseQuery);
  const modules = modulo ? data.modules.filter((m) => m.id === modulo) : data.modules;
  const list = modules.length ? modules : data.modules;
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-extrabold sm:text-3xl">{list.length === 1 ? list[0]?.title : "Treinamento completo"}</h1>
      {list.map((m) => (
        <section key={m.id}>
          {list.length > 1 && <h2 className="text-lg font-bold">{m.title}</h2>}
          {m.description && <p className="mt-1 text-muted-foreground">{m.description}</p>}
          <ul className="mt-4 space-y-2">
            {m.lessons.map((l) => (
              <li key={l.id}>
                <Link to="/painel/aula/$id" params={{ id: l.id }} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border bg-background px-5 py-4 font-semibold transition-colors hover:border-primary">
                  {l.done ? <CheckCircle2 className="size-5 text-primary" /> : <Circle className="size-5 text-input" />}
                  <span className="min-w-0">{l.title}</span>
                </Link>
              </li>
            ))}
            {m.lessons.length === 0 && <li className="rounded-2xl bg-background px-5 py-4 text-muted-foreground">Nenhuma aula publicada neste módulo ainda.</li>}
          </ul>
        </section>
      ))}
      {!modulo && data.access && (
        <section className="grid gap-3 sm:grid-cols-2">
          <LockedModules />
        </section>
      )}
      {modulo && (
        <Link to="/painel/curso" className="inline-block font-semibold text-primary underline underline-offset-4">
          Ver todos os módulos
        </Link>
      )}
    </div>
  );
}
