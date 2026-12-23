import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { createResetLink, getStudent, listStudents, setStudentStatus, updateStudent } from "@/lib/admin.functions";
import { formatBRL, formatDate, ORDER_STATUS_LABEL, USER_STATUS_LABEL } from "@/lib/types";
import { Empty, Field, Loading, PageHeader, Pager, Panel, StatusBadge } from "./kit";

type Filter = "all" | "active" | "pending" | "suspended";

export function Students({ title, description, fixedFilter }: { title: string; description: string; fixedFilter?: Filter }) {
  const list = useServerFn(listStudents);
  const [filter, setFilter] = useState<Filter>(fixedFilter ?? "all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const { data } = useQuery({
    queryKey: ["admin-students", filter, search, page],
    queryFn: () => list({ data: { filter, search, page } }),
    refetchInterval: 15_000,
  });

  return (
    <>
      <PageHeader title={title} description={description}>
        <Input
          aria-label="Buscar"
          placeholder="Buscar por nome, e-mail ou telefone"
          className="w-64 bg-background"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
        {!fixedFilter && (
          <Select
            value={filter}
            onValueChange={(v) => {
              setFilter(v as Filter);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-48 bg-background" aria-label="Filtrar por acesso">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos</SelectItem>
              <SelectItem value="active">Ativos</SelectItem>
              <SelectItem value="pending">Aguardando pagamento</SelectItem>
              <SelectItem value="suspended">Suspensos</SelectItem>
            </SelectContent>
          </Select>
        )}
      </PageHeader>
      {!data ? (
        <Loading />
      ) : data.rows.length === 0 ? (
        <Empty>Nenhum registro encontrado.</Empty>
      ) : (
        <Panel className="p-0 sm:p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead>Telefone</TableHead>
                  <TableHead>Cadastro</TableHead>
                  <TableHead>Oferta</TableHead>
                  <TableHead>Valor</TableHead>
                  <TableHead>Pagamento</TableHead>
                  <TableHead>Acesso</TableHead>
                  <TableHead>Último acesso</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((u) => (
                  <TableRow key={u.id} className="cursor-pointer" onClick={() => setSelected(u.id)}>
                    <TableCell>
                      <button type="button" className="text-left font-semibold hover:text-primary">
                        {u.name}
                      </button>
                      <span className="block text-xs text-muted-foreground">{u.email}</span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{u.phone ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(u.created_at, false)}</TableCell>
                    <TableCell className="max-w-44 truncate">{u.product_name ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums">{u.amount_cents != null ? formatBRL(u.amount_cents) : "—"}</TableCell>
                    <TableCell>{u.order_status ? <StatusBadge status={u.order_status} label={ORDER_STATUS_LABEL[u.order_status] ?? u.order_status} /> : "—"}</TableCell>
                    <TableCell><StatusBadge status={u.status} label={USER_STATUS_LABEL[u.status] ?? u.status} /></TableCell>
                    <TableCell className="whitespace-nowrap">{formatDate(u.last_login_at)}</TableCell>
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
      {selected && <StudentDialog id={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

function StudentDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const fetchStudent = useServerFn(getStudent);
  const save = useServerFn(updateStudent);
  const setStatus = useServerFn(setStudentStatus);
  const reset = useServerFn(createResetLink);
  const { data } = useQuery({ queryKey: ["admin-student", id], queryFn: () => fetchStudent({ data: { id } }) });
  const [form, setForm] = useState<{ name: string; email: string; phone: string } | null>(null);
  const [reason, setReason] = useState("");
  const [link, setLink] = useState<string | null>(null);
  const current = form ?? (data ? { name: data.user.name, email: data.user.email, phone: data.user.phone ?? "" } : null);
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: ["admin-student", id] }), qc.invalidateQueries({ queryKey: ["admin-students"] })]);

  const saveM = useMutation({
    mutationFn: () => save({ data: { id, ...(current ?? { name: "", email: "", phone: "" }) } }),
    onSuccess: async (r) => {
      if (!r.ok) return void toast.error(r.error);
      await refresh();
      toast.success("Dados salvos.");
    },
    onError: () => toast.error("Confira os dados."),
  });
  const statusM = useMutation({
    mutationFn: (status: "active" | "suspended") => setStatus({ data: { id, status, reason } }),
    onSuccess: async () => {
      setReason("");
      await refresh();
      toast.success("Acesso atualizado e registrado na auditoria.");
    },
    onError: () => toast.error("Informe o motivo (mínimo de 3 letras)."),
  });
  const resetM = useMutation({
    mutationFn: () => reset({ data: { id } }),
    onSuccess: (r) => {
      setLink(r.link);
      toast.success(r.emailed ? "E-mail de recuperação enviado." : "Link de recuperação criado.");
    },
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{data?.user.name ?? "Aluno"}</DialogTitle>
          <DialogDescription>Dados, pedidos, pagamentos e progresso. As senhas nunca são exibidas.</DialogDescription>
        </DialogHeader>
        {!data || !current ? (
          <Loading />
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <StatusBadge status={data.user.status} label={USER_STATUS_LABEL[data.user.status] ?? data.user.status} />
              <span className="text-muted-foreground">
                Cadastro em {formatDate(data.user.created_at)} · Último acesso {formatDate(data.user.last_login_at)} · Progresso {data.progress.done}/{data.progress.total} aulas
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome" htmlFor="s-name">
                <Input id="s-name" value={current.name} onChange={(e) => setForm({ ...current, name: e.target.value })} />
              </Field>
              <Field label="Telefone" htmlFor="s-phone">
                <Input id="s-phone" value={current.phone} onChange={(e) => setForm({ ...current, phone: e.target.value })} />
              </Field>
              <div className="sm:col-span-2">
                <Field label="E-mail" htmlFor="s-email">
                  <Input id="s-email" type="email" value={current.email} onChange={(e) => setForm({ ...current, email: e.target.value })} />
                </Field>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => saveM.mutate()} disabled={saveM.isPending}>Salvar dados</Button>
              <Button variant="outline" onClick={() => resetM.mutate()} disabled={resetM.isPending}>Enviar recuperação de senha</Button>
            </div>
            {link && (
              <Field label="Link de recuperação (válido por 24 horas)" hint="Envie este link ao aluno caso o e-mail não chegue.">
                <Input readOnly value={link} onFocus={(e) => e.target.select()} />
              </Field>
            )}

            <div className="rounded-2xl bg-cream p-4">
              <Field label="Alterar acesso manualmente" hint="A alteração fica registrada nos logs de auditoria." htmlFor="s-reason">
                <Input id="s-reason" placeholder="Motivo da alteração" value={reason} onChange={(e) => setReason(e.target.value)} className="bg-background" />
              </Field>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button disabled={statusM.isPending || data.user.status === "active"} onClick={() => statusM.mutate("active")}>Ativar acesso</Button>
                <Button variant="destructive" disabled={statusM.isPending || data.user.status === "suspended"} onClick={() => statusM.mutate("suspended")}>Suspender acesso</Button>
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-bold">Pedidos e pagamentos</h3>
              {data.orders.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum pedido.</p>
              ) : (
                <ul className="divide-y divide-border rounded-2xl border border-border">
                  {data.orders.map((o) => (
                    <li key={o.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-3 text-sm">
                      <span className="min-w-0">
                        <span className="block font-semibold">{o.order_number} · {formatBRL(o.amount_cents)}</span>
                        <span className="block truncate text-muted-foreground">
                          {o.product_name} · {formatDate(o.created_at)}
                          {o.paid_at ? ` · pago em ${formatDate(o.paid_at)}` : ""}
                          {o.payment_method ? ` · ${o.payment_method}` : ""}
                        </span>
                      </span>
                      <StatusBadge status={o.status} label={ORDER_STATUS_LABEL[o.status] ?? o.status} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
