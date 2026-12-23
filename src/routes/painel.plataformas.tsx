import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { getPlatforms } from "@/lib/student.functions";

const platformsQuery = queryOptions({ queryKey: ["platforms"], queryFn: () => getPlatforms() });

export const Route = createFileRoute("/painel/plataformas")({
  loader: ({ context }) => context.queryClient.ensureQueryData(platformsQuery),
  component: Platforms,
  errorComponent: () => <p className="rounded-3xl bg-background p-8 text-center">Não foi possível carregar as plataformas.</p>,
  notFoundComponent: () => <p className="rounded-3xl bg-background p-8 text-center">Página não encontrada.</p>,
});

function Row({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{label}</dt>
      <dd className="mt-0.5 whitespace-pre-line">{value}</dd>
    </div>
  );
}

function Platforms() {
  const { data } = useSuspenseQuery(platformsQuery);
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">Conheça as plataformas</h1>
        <p className="mt-2 text-muted-foreground">
          As plataformas abaixo são empresas independentes. A disponibilidade de projetos varia conforme o país e o perfil e pode mudar sem aviso.
        </p>
      </div>
      {data.map((p) => (
        <article key={p.id} className="rounded-3xl border border-border bg-background p-6 sm:p-8">
          <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
            {p.logo_url ? (
              <img src={p.logo_url} alt="" loading="lazy" className="size-14 rounded-2xl border border-border object-contain" />
            ) : (
              <span className="flex size-14 items-center justify-center rounded-2xl bg-primary-soft font-display text-xl font-extrabold text-accent-foreground">{p.name.charAt(0)}</span>
            )}
            <h2 className="min-w-0 text-xl font-bold">{p.name}</h2>
          </div>
          <p className="mt-4 text-foreground/90">{p.description}</p>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <Row label="Países atendidos" value={p.countries} />
            <Row label="Tipo de tarefa" value={p.task_type} />
            <Row label="Como se cadastrar" value={p.signup_steps} />
            <Row label="Requisitos" value={p.requirements} />
            <Row label="Como encontrar projetos" value={p.how_to_find} />
            <Row label="Pagamentos" value={p.payment_information} />
            <Row label="Observações" value={p.notes} />
          </dl>
          {p.official_url && (
            <a href={p.official_url} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-bold text-primary-foreground hover:bg-primary-hover">
              Acessar site oficial <ExternalLink className="size-4" />
            </a>
          )}
        </article>
      ))}
      {data.length === 0 && <p className="rounded-3xl bg-background p-8 text-center text-muted-foreground">Nenhuma plataforma cadastrada no momento.</p>}
    </div>
  );
}
