import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Field, Loading, PageHeader, Panel } from "@/components/admin/kit";
import { FormError } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSecurity, revokeOtherSessions } from "@/lib/admin.functions";
import { changePassword } from "@/lib/student.functions";
import { formatDate, passwordProblem } from "@/lib/types";

export const Route = createFileRoute("/admin/seguranca")({ component: Security });

function Security() {
  const qc = useQueryClient();
  const fetchSecurity = useServerFn(getSecurity);
  const change = useServerFn(changePassword);
  const revoke = useServerFn(revokeOtherSessions);
  const { data } = useQuery({ queryKey: ["admin-security"], queryFn: () => fetchSecurity() });
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState<string | null>(null);
  const passM = useMutation({
    mutationFn: () => change({ data: { current, next } }),
    onSuccess: (r) => {
      if (!r.ok) return setError(r.error ?? "Não foi possível alterar.");
      setCurrent("");
      setNext("");
      toast.success("Senha alterada.");
    },
    onError: () => setError("Não foi possível alterar."),
  });
  const revokeM = useMutation({
    mutationFn: () => revoke(),
    onSuccess: () => { toast.success("As outras sessões foram encerradas."); void qc.invalidateQueries({ queryKey: ["admin-security"] }); },
  });
  if (!data) return <Loading />;
  return (
    <>
      <PageHeader title="Segurança" description={`Conta administrativa: ${data.email}`} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Alterar senha do administrador">
          <div className="space-y-4">
            <Field label="Senha atual" htmlFor="sec-cur"><Input id="sec-cur" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} /></Field>
            <Field label="Nova senha" htmlFor="sec-new" hint="Mínimo de 8 caracteres, com letras e números."><Input id="sec-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></Field>
            <FormError message={error} />
            <Button
              disabled={passM.isPending}
              onClick={() => {
                const problem = passwordProblem(next);
                if (problem) return setError(problem);
                setError(null);
                passM.mutate();
              }}
            >
              Alterar senha
            </Button>
          </div>
        </Panel>
        <Panel title="Sessões ativas" actions={<Button variant="outline" onClick={() => revokeM.mutate()} disabled={revokeM.isPending}>Encerrar as outras sessões</Button>}>
          <ul className="divide-y divide-border text-sm">
            {data.sessions.map((s) => (
              <li key={s.id} className="py-2.5">
                <p className="font-semibold">IP {s.ip_address || "desconhecido"} · desde {formatDate(s.created_at)}</p>
                <p className="truncate text-muted-foreground">{s.user_agent}</p>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">Falhas de login nas últimas 24 horas: <strong className="text-foreground">{data.failedLast24h}</strong></p>
        </Panel>
        <Panel title="Proteções ativas" className="lg:col-span-2">
          <ul className="grid list-disc gap-x-8 gap-y-1.5 pl-5 text-sm sm:grid-cols-2">
            <li>Senhas guardadas apenas com hash bcrypt.</li>
            <li>Sessões em cookie HttpOnly, Secure e SameSite.</li>
            <li>Sessão do administrador expira em 24 horas.</li>
            <li>Bloqueio após 8 tentativas de login erradas em 15 minutos.</li>
            <li>Preço e liberação de acesso decididos somente no servidor.</li>
            <li>Notificações de pagamento conferidas na InfinitePay antes de liberar acesso.</li>
            <li>Token da Meta criptografado e nunca enviado ao navegador.</li>
            <li>Alterações de acesso e pagamento registradas na auditoria.</li>
          </ul>
        </Panel>
      </div>
    </>
  );
}
