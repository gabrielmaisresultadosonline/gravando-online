import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Field, Loading, PageHeader, Panel, StatusBadge } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { getIntegrations, saveIntegrations, sendTestMetaEvent } from "@/lib/admin.functions";
import { formatDate } from "@/lib/types";

export const Route = createFileRoute("/admin/integracoes")({ component: Integrations });

type Data = Awaited<ReturnType<typeof getIntegrations>>;

function Integrations() {
  const fetchData = useServerFn(getIntegrations);
  const { data } = useQuery({ queryKey: ["admin-integrations"], queryFn: () => fetchData(), refetchInterval: 15_000 });
  return (
    <>
      <PageHeader title="Pixels e integrações" description="Meta Pixel no navegador e Conversions API no servidor, com o mesmo identificador de evento para evitar contagem em dobro." />
      {!data ? <Loading /> : <Form data={data} />}
    </>
  );
}

function Form({ data }: { data: Data }) {
  const qc = useQueryClient();
  const save = useServerFn(saveIntegrations);
  const test = useServerFn(sendTestMetaEvent);
  const [enabled, setEnabled] = useState(data.enabled);
  const [pixelId, setPixelId] = useState(data.pixelId);
  const [token, setToken] = useState("");
  const [testEventCode, setTestEventCode] = useState(data.testEventCode);
  const [environment, setEnvironment] = useState(data.environment);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-integrations"] });
  const saveM = useMutation({
    mutationFn: () => save({ data: { enabled, pixelId, token, testEventCode, environment } }),
    onSuccess: () => { setToken(""); toast.success("Integração salva."); void refresh(); },
    onError: () => toast.error("Confira os campos. O Pixel ID tem apenas números."),
  });
  const testM = useMutation({
    mutationFn: () => test(),
    onSuccess: (r) => { if (r.ok) toast.success("Evento de teste aceito pela Meta."); else toast.error(`A Meta não aceitou o evento: ${r.detail.slice(0, 160)}`); void refresh(); },
  });
  return (
    <div className="space-y-6">
      <Panel title="Meta Pixel e Conversions API" actions={<Switch checked={enabled} onCheckedChange={setEnabled} aria-label="Integração ativa" />}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Meta Pixel ID" htmlFor="i-pixel"><Input id="i-pixel" inputMode="numeric" value={pixelId} onChange={(e) => setPixelId(e.target.value)} /></Field>
          <Field label="Identificação do ambiente" htmlFor="i-env"><Input id="i-env" value={environment} onChange={(e) => setEnvironment(e.target.value)} /></Field>
          <div className="sm:col-span-2">
            <Field label="Access Token da Conversions API" htmlFor="i-token" hint={data.hasToken ? "Já existe um token salvo e criptografado. Preencha só para trocar. O token nunca é enviado ao navegador." : "O token fica criptografado no servidor e nunca é enviado ao navegador."}>
              <Input id="i-token" type="password" autoComplete="off" placeholder={data.hasToken ? "••••••••••••" : ""} value={token} onChange={(e) => setToken(e.target.value)} />
            </Field>
          </div>
          <Field label="Test Event Code" htmlFor="i-test" hint="Use só durante os testes no Gerenciador de Eventos e apague depois."><Input id="i-test" value={testEventCode} onChange={(e) => setTestEventCode(e.target.value)} /></Field>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => saveM.mutate()} disabled={saveM.isPending}>Salvar integração</Button>
          <Button variant="outline" onClick={() => testM.mutate()} disabled={testM.isPending}>Enviar evento de teste</Button>
        </div>
        <ul className="mt-5 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
          <li>PageView: ao abrir uma página comercial.</li>
          <li>InitiateCheckout: ao iniciar o pagamento, depois do cadastro.</li>
          <li>Purchase: somente depois que a InfinitePay confirma o pagamento. Nunca ao abrir a página de sucesso.</li>
        </ul>
      </Panel>
      <Panel title="Histórico de eventos enviados à Meta">
        {data.events.length === 0 ? (
          <p className="py-4 text-center text-muted-foreground">Nenhum evento enviado ainda.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {data.events.map((e) => (
              <li key={e.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="font-semibold">{e.event_name}</span> <span className="text-muted-foreground">· {formatDate(e.created_at)}</span>
                  {e.status !== "sent" && <span className="block truncate text-xs text-destructive">{e.response}</span>}
                </span>
                <StatusBadge status={e.status} label={e.status === "sent" ? "Enviado" : "Erro"} />
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
