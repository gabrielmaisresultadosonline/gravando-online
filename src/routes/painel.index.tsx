import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2, ChevronRight, PlayCircle } from "lucide-react";
import { LockedModules } from "@/components/LockedModules";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { courseQuery } from "@/lib/queries";

export const Route = createFileRoute("/painel/")({ component: Dashboard });

function Dashboard() {
  const { data } = useSuspenseQuery(courseQuery);
  const lessons = data.modules.flatMap((m) => m.lessons);
  const done = lessons.filter((l) => l.done).length;
  const pct = lessons.length ? Math.round((done / lessons.length) * 100) : 0;
  const next = lessons.find((l) => !l.done) ?? lessons[0];
  return (
    <div className="space-y-6">
      <section className="rounded-3xl bg-foreground p-7 text-background sm:p-9">
        <h1 className="text-2xl font-extrabold text-balance sm:text-4xl">Olá, {data.user.name.split(" ")[0]}! Seja bem-vindo ao seu treinamento.</h1>
        <div className="mt-6">
          <div className="mb-2 flex justify-between text-sm font-semibold">
            <span>Seu progresso</span>
            <span className="tabular-nums">{pct}%</span>
          </div>
          <Progress value={pct} className="h-3 bg-background/20" />
          <p className="mt-3 text-sm text-background/70">
            {done} {done === 1 ? "aula concluída" : "aulas concluídas"} · {lessons.length - done} {lessons.length - done === 1 ? "pendente" : "pendentes"}
          </p>
        </div>
        {next && (
          <Button asChild variant="cta" size="xl" className="mt-6 w-full sm:w-auto">
            <Link to="/painel/aula/$id" params={{ id: next.id }}>
              <PlayCircle className="size-5!" /> {done > 0 ? "CONTINUAR ESTUDANDO" : "COMEÇAR AGORA"}
            </Link>
          </Button>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-xl font-bold">Módulos</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {data.modules.map((m, i) => {
            const d = m.lessons.filter((l) => l.done).length;
            const complete = m.lessons.length > 0 && d === m.lessons.length;
            return (
              <Link key={m.id} to="/painel/curso" search={{ modulo: m.id }} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border bg-background p-5 transition-colors hover:border-primary">
                <span className="flex size-11 items-center justify-center rounded-xl bg-primary-soft font-display text-lg font-extrabold text-accent-foreground">
                  {complete ? <CheckCircle2 className="size-6 text-primary" /> : i + 1}
                </span>
                <span className="min-w-0">
                  <span className="block font-bold">{m.title}</span>
                  <span className="block text-sm text-muted-foreground">
                    {d} de {m.lessons.length} aulas
                  </span>
                </span>
                <ChevronRight className="size-5 text-muted-foreground" />
              </Link>
            );
          })}
          {data.access && <LockedModules />}
        </div>
      </section>
    </div>
  );
}
