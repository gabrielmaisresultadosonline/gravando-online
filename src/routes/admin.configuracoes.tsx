import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { PairsEditor } from "@/components/admin/editors";
import { Field, Loading, PageHeader, Panel } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getSiteSettings, saveSiteSetting } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/configuracoes")({ component: SettingsPage });

type Data = Awaited<ReturnType<typeof getSiteSettings>>;

function SettingsPage() {
  const fetchSettings = useServerFn(getSiteSettings);
  const { data } = useQuery({ queryKey: ["admin-site"], queryFn: () => fetchSettings() });
  return (
    <>
      <PageHeader title="Configurações" description="Dados gerais do site, pagamento e limites." />
      {!data ? <Loading /> : <Form data={data} />}
    </>
  );
}

function Form({ data }: { data: Data }) {
  const qc = useQueryClient();
  const save = useServerFn(saveSiteSetting);
  const [site, setSite] = useState(data.site);
  const [faq, setFaq] = useState(data.faq);
  const done = async (label: string) => { await qc.invalidateQueries({ queryKey: ["admin-site"] }); toast.success(label); };
  const siteM = useMutation({
    mutationFn: () => save({ data: { key: "site", value: site } }),
    onSuccess: () => done("Configurações salvas."),
    onError: () => toast.error("Confira os campos. A InfiniteTag não leva o símbolo $."),
  });
  const faqM = useMutation({
    mutationFn: () => save({ data: { key: "faq", value: faq.filter((f) => f.q.trim() && f.a.trim()) } }),
    onSuccess: () => done("Dúvidas frequentes salvas."),
    onError: () => toast.error("Confira as perguntas."),
  });
  return (
    <div className="space-y-6">
      <Panel title="Geral">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome da empresa" htmlFor="c-name"><Input id="c-name" value={site.company_name} onChange={(e) => setSite({ ...site, company_name: e.target.value })} /></Field>
          <Field label="InfiniteTag da InfinitePay" htmlFor="c-handle" hint="Seu nome de usuário no app InfinitePay, sem o símbolo $.">
            <Input id="c-handle" value={site.infinitepay_handle} onChange={(e) => setSite({ ...site, infinitepay_handle: e.target.value })} />
          </Field>
          <Field label="E-mail de contato" htmlFor="c-email" hint="Aparece na página de Contato."><Input id="c-email" type="email" value={site.contact_email} onChange={(e) => setSite({ ...site, contact_email: e.target.value })} /></Field>
          <Field label="WhatsApp de contato" htmlFor="c-wa" hint="Com DDD. Aparece na página de Contato."><Input id="c-wa" inputMode="tel" value={site.contact_whatsapp} onChange={(e) => setSite({ ...site, contact_whatsapp: e.target.value })} /></Field>
          <Field label="Tamanho máximo de cada vídeo (MB)" htmlFor="c-max"><Input id="c-max" type="number" min={10} value={site.max_upload_mb} onChange={(e) => setSite({ ...site, max_upload_mb: Number(e.target.value) || 10 })} /></Field>
        </div>
        <Button className="mt-5" onClick={() => siteM.mutate()} disabled={siteM.isPending}>Salvar configurações</Button>
      </Panel>
      <Panel title="Dúvidas frequentes da área de membros">
        <PairsEditor items={faq} onChange={setFaq} first="q" second="a" firstLabel="Pergunta" secondLabel="Resposta" addLabel="Adicionar pergunta" />
        <Button className="mt-5" onClick={() => faqM.mutate()} disabled={faqM.isPending}>Salvar dúvidas frequentes</Button>
      </Panel>
    </div>
  );
}
