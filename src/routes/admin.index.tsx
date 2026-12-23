import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Loading, PageHeader, Panel, todayISO } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getDashboard } from "@/lib/admin.functions";
import { formatBRL, formatDate } from "@/lib/types";

export const Route = createFileRoute("/admin/")({ component: Dashboard });

const PRESETS = [
  { key: "today", label: "Hoje", days: 0 },
  { key: "7", label: "7 dias", days: 6 },
  { key: "30", label: "30 dias", days: 29 },
] as const;

function Stat({ label, value, strong }: { label: string; value: string | number; strong?: boolean }) {
  return (
    <div className={`rounded-2xl border p-4 ${strong ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background"}`}>
      <p className={`text-xs font-bold tracking-wide uppercase ${strong ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{label}</p>
      <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums">{value}</p>
    </div>
  );
}

function Dashboard() {
  const fetchDash = useServerFn(getDashboard);
  const [preset, setPreset] = useState<string>("7");
  const [from, setFrom] = useState(todayISO(-6));
  const [to, setTo] = useState(todayISO());
  // Atualização automática: uma nova venda aparece sem recarregar a página.
  const { data } = useQuery({
    queryKey: ["admin-dashboard", from, to],
    queryFn: () => fetchDash({ data: { from, to } }),
    refetchInterval: 10_000,
  });

  return (
    <>
      <PageHeader title="Dashboard" description="Atualizado automaticamente a cada 10 segundos.">
        {PRESETS.map((p) => (
          <Button
            key={p.key}
            variant={preset === p.key ? "default" : "outline"}
            onClick={() => {
              setPreset(p.key);
              setFrom(todayISO(-p.days));
              setTo(todayISO());
            }}
          >
            {p.label}
          </Button>
        ))}
        <Input type="date" aria-label="Data inicial" className="w-auto bg-background" value={from} max={to} onChange={(e) => { setPreset("custom"); if (e.target.value) setFrom(e.target.value); }} />
        <Input type="date" aria-label="Data final" className="w-auto bg-background" value={to} min={from} onChange={(e) => { setPreset("custom"); if (e.target.value) setTo(e.target.value); }} />
      </PageHeader>
      {!data ? (
        <Loading />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat strong label="Faturamento total" value={formatBRL(data.revenue)} />
            <Stat label="Pagamentos aprovados" value={data.paid} />
            <Stat label="Taxa de conversão" value={`${data.conversion.toFixed(1)}%`} />
            <Stat label="Alunos ativos" value={data.activeStudents} />
            <Stat label="Visitantes" value={data.visitors} />
            <Stat label="Visualizações" value={data.pageviews} />
            <Stat label="Cliques em comprar" value={data.buyClicks} />
            <Stat label="Cadastros iniciados" value={data.signupStarted} />
            <Stat label="Cadastros concluídos" value={data.signupCompleted} />
            <Stat label="Checkouts iniciados" value={data.checkouts} />
            <Stat label="Pagamentos pendentes" value={data.pending} />
            <Stat label="Pagamentos cancelados" value={data.cancelled} />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Faturamento por dia">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series.map((s) => ({ ...s, valor: s.revenue / 100 }))}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} width={48} />
                    <Tooltip formatter={(v) => formatBRL(Number(v) * 100)} cursor={{ fill: "var(--accent)" }} />
                    <Bar dataKey="valor" name="Faturamento" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel title="Visitantes e vendas por dia">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.series}>
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={12} />
                    <YAxis tickLine={false} axisLine={false} fontSize={12} width={36} allowDecimals={false} />
                    <Tooltip cursor={{ fill: "var(--accent)" }} />
                    <Bar dataKey="visitors" name="Visitantes" fill="var(--foreground)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="sales" name="Vendas" fill="var(--primary)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Faturamento por oferta">
              <ul className="divide-y divide-border">
                {data.byOffer.map((o) => (
                  <li key={o.slug} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{o.name}</span>
                      <span className="text-sm text-muted-foreground">/{o.slug} · {o.paid} {o.paid === 1 ? "venda" : "vendas"}</span>
                    </span>
                    <span className="font-display text-lg font-extrabold tabular-nums">{formatBRL(o.revenue)}</span>
                  </li>
                ))}
              </ul>
            </Panel>
            <Panel title="Últimas vendas">
              {data.latest.length === 0 ? (
                <p className="py-6 text-center text-muted-foreground">Nenhuma venda confirmada ainda.</p>
              ) : (
                <ul className="divide-y divide-border">
                  {data.latest.map((o) => (
                    <li key={o.order_number} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-3">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">{o.name}</span>
                        <span className="text-sm text-muted-foreground">{formatDate(o.paid_at)}</span>
                      </span>
                      <span className="font-bold tabular-nums text-primary">{formatBRL(o.amount_cents)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Panel>
          </div>
        </div>
      )}
    </>
  );
}
