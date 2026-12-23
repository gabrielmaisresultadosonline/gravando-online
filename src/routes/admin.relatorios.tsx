import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Download } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { downloadCsv, Loading, PageHeader, Panel, todayISO } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { exportOrders, getDashboard } from "@/lib/admin.functions";
import { formatBRL, formatDate, ORDER_STATUS_LABEL } from "@/lib/types";

export const Route = createFileRoute("/admin/relatorios")({ component: Reports });

function Reports() {
  const fetchDash = useServerFn(getDashboard);
  const fetchExport = useServerFn(exportOrders);
  const [from, setFrom] = useState(todayISO(-29));
  const [to, setTo] = useState(todayISO());
  const { data } = useQuery({ queryKey: ["admin-dashboard", from, to], queryFn: () => fetchDash({ data: { from, to } }) });
  const exportM = useMutation({
    mutationFn: () => fetchExport({ data: { from, to } }),
    onSuccess: (rows) => {
      if (rows.length === 0) return void toast.message("Nenhum pedido no período.");
      downloadCsv(`pedidos-${from}-a-${to}.csv`, [
        ["Pedido", "Nome", "E-mail", "Telefone", "Produto", "Valor", "Status", "Criado em", "Aprovado em", "Transação"],
        ...rows.map((r) => [r.order_number, r.name, r.email, r.phone, r.product_name, (r.amount_cents / 100).toFixed(2).replace(".", ","), ORDER_STATUS_LABEL[r.status] ?? r.status, formatDate(r.created_at), formatDate(r.paid_at), r.transaction_nsu]),
      ]);
    },
  });
  const funnel = data
    ? [
        ["Visitantes", data.visitors],
        ["Cliques em comprar", data.buyClicks],
        ["Cadastros iniciados", data.signupStarted],
        ["Cadastros concluídos", data.signupCompleted],
        ["Checkouts iniciados", data.checkouts],
        ["Pagamentos aprovados", data.paid],
      ] as const
    : [];
  const top = Math.max(1, ...funnel.map((f) => f[1]));
  return (
    <>
      <PageHeader title="Relatórios" description="Funil de vendas e resultado por oferta no período escolhido.">
        <Input type="date" aria-label="Data inicial" className="w-auto bg-background" value={from} max={to} onChange={(e) => e.target.value && setFrom(e.target.value)} />
        <Input type="date" aria-label="Data final" className="w-auto bg-background" value={to} min={from} onChange={(e) => e.target.value && setTo(e.target.value)} />
        <Button variant="outline" onClick={() => exportM.mutate()} disabled={exportM.isPending}><Download /> Exportar pedidos (CSV)</Button>
      </PageHeader>
      {!data ? (
        <Loading />
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title="Funil de vendas">
            <ul className="space-y-3">
              {funnel.map(([label, value]) => (
                <li key={label}>
                  <div className="mb-1 flex justify-between text-sm font-semibold">
                    <span>{label}</span>
                    <span className="tabular-nums">{value}</span>
                  </div>
                  <div className="h-3 rounded-full bg-cream">
                    <div className="h-3 rounded-full bg-primary" style={{ width: `${(value / top) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-muted-foreground">Taxa de conversão (pagamentos ÷ visitantes): <strong className="text-foreground">{data.conversion.toFixed(2)}%</strong></p>
          </Panel>
          <Panel title="Resultado por oferta">
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Oferta</TableHead>
                    <TableHead>Pedidos</TableHead>
                    <TableHead>Pagos</TableHead>
                    <TableHead>Faturamento</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.byOffer.map((o) => (
                    <TableRow key={o.slug}>
                      <TableCell className="font-semibold">/{o.slug}</TableCell>
                      <TableCell className="tabular-nums">{o.orders}</TableCell>
                      <TableCell className="tabular-nums">{o.paid}</TableCell>
                      <TableCell className="tabular-nums">{formatBRL(o.revenue)}</TableCell>
                    </TableRow>
                  ))}
                  <TableRow>
                    <TableCell className="font-bold">Total</TableCell>
                    <TableCell />
                    <TableCell className="font-bold tabular-nums">{data.paid}</TableCell>
                    <TableCell className="font-bold tabular-nums">{formatBRL(data.revenue)}</TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            </div>
          </Panel>
        </div>
      )}
    </>
  );
}
