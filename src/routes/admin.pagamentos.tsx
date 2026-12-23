import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Empty, Loading, PageHeader, Pager, Panel, StatusBadge } from "@/components/admin/kit";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { listPayments } from "@/lib/admin.functions";
import { formatBRL, formatDate, ORDER_STATUS_LABEL } from "@/lib/types";

export const Route = createFileRoute("/admin/pagamentos")({ component: Payments });

function Payments() {
  const list = useServerFn(listPayments);
  const [page, setPage] = useState(1);
  const { data } = useQuery({ queryKey: ["admin-payments", page], queryFn: () => list({ data: { page } }), refetchInterval: 10_000 });
  return (
    <>
      <PageHeader title="Pagamentos" description="Pagamentos confirmados pela InfinitePay ou liberados manualmente." />
      {!data ? (
        <Loading />
      ) : data.rows.length === 0 ? (
        <Empty>Nenhum pagamento confirmado ainda.</Empty>
      ) : (
        <Panel className="p-0 sm:p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Pedido</TableHead>
                  <TableHead>Comprador</TableHead>
                  <TableHead>Origem</TableHead>
                  <TableHead>Forma</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Transação</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Pago em</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-semibold whitespace-nowrap">{p.order_number}</TableCell>
                    <TableCell>{p.name}</TableCell>
                    <TableCell>{p.provider === "manual" ? "Manual" : "InfinitePay"}</TableCell>
                    <TableCell>{p.payment_method === "pix" ? "Pix" : p.payment_method === "credit_card" ? "Cartão" : (p.payment_method ?? "—")}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{formatBRL(p.amount_cents)}</TableCell>
                    <TableCell className="max-w-40 truncate text-xs">{p.provider_transaction_id}</TableCell>
                    <TableCell><StatusBadge status={p.status} label={ORDER_STATUS_LABEL[p.status] ?? p.status} /></TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(p.paid_at)}</TableCell>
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
    </>
  );
}
