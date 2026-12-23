import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Empty, Field, Loading, PageHeader, Panel, StatusBadge, UploadInput } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { deletePlatform, listPlatformsAdmin, savePlatform } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/plataformas")({ component: Platforms });

interface Form {
  id: string | null;
  name: string;
  description: string;
  logo_url: string;
  official_url: string;
  countries: string;
  task_type: string;
  signup_steps: string;
  requirements: string;
  how_to_find: string;
  payment_information: string;
  notes: string;
  active: boolean;
  position: number;
}
const EMPTY: Form = { id: null, name: "", description: "", logo_url: "", official_url: "https://", countries: "", task_type: "", signup_steps: "", requirements: "", how_to_find: "", payment_information: "", notes: "", active: true, position: 0 };
const LONG: [keyof Form, string][] = [
  ["description", "Descrição"],
  ["signup_steps", "Como realizar o cadastro"],
  ["requirements", "Requisitos"],
  ["how_to_find", "Como encontrar projetos"],
  ["payment_information", "Como funcionam os pagamentos"],
  ["notes", "Observações sobre disponibilidade"],
];

function Platforms() {
  const qc = useQueryClient();
  const list = useServerFn(listPlatformsAdmin);
  const save = useServerFn(savePlatform);
  const remove = useServerFn(deletePlatform);
  const { data } = useQuery({ queryKey: ["admin-platforms"], queryFn: () => list() });
  const [f, setF] = useState<Form | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-platforms"] });
  const saveM = useMutation({
    mutationFn: (form: Form) => save({ data: form }),
    onSuccess: () => { toast.success("Plataforma salva."); setF(null); void refresh(); },
    onError: () => toast.error("Informe o nome e o link oficial começando com https://"),
  });
  const delM = useMutation({ mutationFn: (id: string) => remove({ data: { id } }), onSuccess: () => { toast.success("Plataforma removida."); void refresh(); } });

  return (
    <>
      <PageHeader title="Plataformas cadastradas" description="Cadastre apenas plataformas verificadas e nunca as apresente como garantidas.">
        <Button onClick={() => setF({ ...EMPTY, position: (data?.length ?? 0) + 1 })}><Plus /> Nova plataforma</Button>
      </PageHeader>
      {!data ? (
        <Loading />
      ) : data.length === 0 ? (
        <Empty>Nenhuma plataforma cadastrada.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.map((p) => (
            <Panel key={p.id}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="font-bold">{p.position}. {p.name}</p>
                  <p className="truncate text-sm text-muted-foreground">{p.official_url}</p>
                  <div className="mt-2"><StatusBadge status={p.active ? "active" : "off"} label={p.active ? "Ativa" : "Desativada"} /></div>
                </div>
                <div className="flex">
                  <Button variant="ghost" size="icon" aria-label="Editar plataforma" onClick={() => setF({ ...p, logo_url: p.logo_url ?? "" })}><Pencil /></Button>
                  <Button variant="ghost" size="icon" aria-label="Remover plataforma" onClick={() => { if (window.confirm(`Remover a plataforma "${p.name}"?`)) delM.mutate(p.id); }}><Trash2 /></Button>
                </div>
              </div>
            </Panel>
          ))}
        </div>
      )}
      {f && (
        <Dialog open onOpenChange={(o) => !o && setF(null)}>
          <DialogContent className="max-h-[92vh] max-w-2xl overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{f.id ? "Editar plataforma" : "Nova plataforma"}</DialogTitle>
              <DialogDescription>As informações aparecem no catálogo da área de membros.</DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
                <Field label="Nome da plataforma" htmlFor="p-name"><Input id="p-name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
                <Field label="Ordem" htmlFor="p-pos"><Input id="p-pos" type="number" min={0} value={f.position} onChange={(e) => setF({ ...f, position: Number(e.target.value) || 0 })} /></Field>
              </div>
              <Field label="Link oficial" htmlFor="p-url"><Input id="p-url" value={f.official_url} onChange={(e) => setF({ ...f, official_url: e.target.value })} /></Field>
              <Field label="Logotipo"><UploadInput value={f.logo_url} onChange={(v) => setF({ ...f, logo_url: v })} /></Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Países atendidos" htmlFor="p-c"><Input id="p-c" value={f.countries} onChange={(e) => setF({ ...f, countries: e.target.value })} /></Field>
                <Field label="Tipo de tarefa" htmlFor="p-t"><Input id="p-t" value={f.task_type} onChange={(e) => setF({ ...f, task_type: e.target.value })} /></Field>
              </div>
              {LONG.map(([key, label]) => (
                <Field key={key} label={label} htmlFor={`p-${key}`}>
                  <Textarea id={`p-${key}`} rows={2} value={String(f[key])} onChange={(e) => setF({ ...f, [key]: e.target.value })} />
                </Field>
              ))}
              <label className="flex items-center gap-3 text-sm font-semibold"><Switch checked={f.active} onCheckedChange={(v) => setF({ ...f, active: v })} /> Ativa (visível para os alunos)</label>
              <Button onClick={() => saveM.mutate(f)} disabled={saveM.isPending}>Salvar plataforma</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
