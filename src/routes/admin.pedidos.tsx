import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Empty, Field, Loading, PageHeader, Pager, Panel, StatusBadge } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getOrder, listOrders, recheckOrder, setOrderStatus } from "@/lib/admin.functions";
import { formatBRL, formatDate, ORDER_STATUS_LABEL } from "@/lib/types";

export const Route = createFileRoute("/admin/pedidos")({ component: Orders });

type NewStatus = "paid" | "cancelled" | "refunded" | "chargeback" | "failed";

function Orders() {
  const list = useServerFn(listOrders);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: ["admin-orders", status, search, page],
    queryFn: () => list({ data: { status, search, page } }),
    refetchInterval: 10_000,
  });
  return (
    <>
      <PageHeader title="Pedidos" description="Atualizado automaticamente. Clique em um pedido para ver o histórico.">
        <Input aria-label="Buscar" placeholder="Número, nome, e-mail ou transação" className="w-64 bg-background" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        <Select value={status} onValueChange={(v) => { setStatus(v); setPage(1); }}>
          <SelectTrigger className="w-44 bg-background" aria-label="Filtrar por status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            {Object.entries(ORDER_STATUS_LABEL).map(([k, v]) => (
              <SelectItem key={k} value={k}>{v}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PageHeader>
      {!data ? (
        <Loading />
      ) : data.rows.length === 0 ? (
        <Empty>Nenhum pedido encontrado.</Empty>
      ) : (
        <Panel className="p-0 sm:p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pedido</TableHead>
                  <TableHead>Comprador</TableHead>
                  <TableHead>Produto</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Criado em</TableHead>
                  <TableHead>Transação</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Aprovado em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((o) => (
                  <TableRow key={o.id} className="cursor-pointer" onClick={() => setSelected(o.id)}>
                    <TableCell>
                      <button type="button" className="font-semibold whitespace-nowrap hover:text-primary">{o.order_number}</button>
                    </TableCell>
                    <TableCell>
                      {o.name}
                      <span className="block text-xs text-muted-foreground">{o.email}</span>
                    </TableCell>
                    <TableCell className="max-w-44 truncate">{o.product_name}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{formatBRL(o.amount_cents)}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(o.created_at)}</TableCell>
                    <TableCell className="max-w-32 truncate text-xs">{o.transaction_nsu ?? "—"}</TableCell>
                    <TableCell><StatusBadge status={o.status} label={ORDER_STATUS_LABEL[o.status] ?? o.status} /></TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(o.paid_at)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="px-5 pb-4">
            <Pager page={page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
          </div>
        </Panel>
      )}
      {selected && <OrderDialog id={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function OrderDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const fetchOrder = useServerFn(getOrder);
  const change = useServerFn(setOrderStatus);
  const recheck = useServerFn(recheckOrder);
  const { data } = useQuery({ queryKey: ["admin-order", id], queryFn: () => fetchOrder({ data: { id } }) });
  const [next, setNext] = useState<NewStatus>("paid");
  const [reason, setReason] = useState("");
  const refresh = () =>
    Promise.all([qc.invalidateQueries({ queryKey: ["admin-order", id] }), qc.invalidateQueries({ queryKey: ["admin-orders"] }), qc.invalidateQueries({ queryKey: ["admin-dashboard"] })]);
  const changeM = useMutation({
    mutationFn: () => change({ data: { id, status: next, reason } }),
    onSuccess: async (r) => {
      if (!r.ok) return void toast.error(r.error);
      setReason("");
      await refresh();
      toast.success("Status alterado e registrado na auditoria.");
    },
    onError: () => toast.error("Informe o motivo (mínimo de 3 letras)."),
  });
  const recheckM = useMutation({
    mutationFn: () => recheck({ data: { id } }),
    onSuccess: async (r) => {
      await refresh();
      toast.message(r.message);
    },
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Pedido {data?.order.order_number ?? ""}</DialogTitle>
          <DialogDescription>Detalhes, pagamentos e histórico do pedido.</DialogDescription>
        </DialogHeader>
        {!data ? (
          <Loading />
        ) : (
          <div className="space-y-5 text-sm">
            <dl className="grid gap-3 sm:grid-cols-2">
              {[
                ["Comprador", `${data.order.name} (${data.order.email})`],
                ["Produto", data.order.product_name],
                ["Valor", formatBRL(data.order.amount_cents)],
                ["Status", ORDER_STATUS_LABEL[data.order.status] ?? data.order.status],
                ["Criado em", formatDate(data.order.created_at)],
                ["Aprovado em", formatDate(data.order.paid_at)],
                ["Transação", data.order.transaction_nsu ?? "—"],
                ["Fatura InfinitePay", data.order.invoice_slug ?? "—"],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs font-bold tracking-wide text-muted-foreground uppercase">{k}</dt>
                  <dd className="break-words">{v}</dd>
                </div>
              ))}
            </dl>
            {data.order.receipt_url && (
              <a href={data.order.receipt_url} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-4">Abrir comprovante</a>
            )}
            <div>
              <h3 className="mb-2 font-bold">Pagamentos</h3>
              {data.payments.length === 0 ? (
                <p className="text-muted-foreground">Nenhum pagamento registrado.</p>
              ) : (
                <ul className="divide-y divide-border rounded-2xl border border-border">
                  {data.payments.map((p) => (
                    <li key={p.id} className="px-4 py-3">
                      {p.provider} · {p.payment_method ?? "—"} · {formatBRL(p.amount_cents)} · {ORDER_STATUS_LABEL[p.status] ?? p.status} · {formatDate(p.paid_at)}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="mb-2 font-bold">Histórico</h3>
              {data.history.length === 0 ? (
                <p className="text-muted-foreground">Sem eventos além da criação do pedido.</p>
              ) : (
                <ul className="space-y-1.5">
                  {data.history.map((h, i) => (
                    <li key={i}>
                      <span className="text-muted-foreground">{formatDate(h.ts)}</span> — {h.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {data.order.status === "pending" && (
              <Button variant="outline" disabled={recheckM.isPending} onClick={() => recheckM.mutate()}>Consultar pagamento na InfinitePay</Button>
            )}
            <div className="rounded-2xl bg-cream p-4">
              <p className="mb-3 font-bold">Alterar status manualmente</p>
              <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
                <Select value={next} onValueChange={(v) => setNext(v as NewStatus)}>
                  <SelectTrigger className="bg-background" aria-label="Novo status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="paid">Pago (libera acesso)</SelectItem>
                    <SelectItem value="cancelled">Cancelado</SelectItem>
                    <SelectItem value="refunded">Reembolsado</SelectItem>
                    <SelectItem value="chargeback">Chargeback</SelectItem>
                    <SelectItem value="failed">Recusado</SelectItem>
                  </SelectContent>
                </Select>
                <Field label="" htmlFor="o-reason">
                  <Input id="o-reason" aria-label="Motivo da alteração" placeholder="Motivo da alteração" className="bg-background" value={reason} onChange={(e) => setReason(e.target.value)} />
                </Field>
              </div>
              <Button className="mt-3" disabled={changeM.isPending} onClick={() => changeM.mutate()}>Aplicar alteração</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
