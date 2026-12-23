import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { VideoSelect } from "@/components/admin/editors";
import { Field, Loading, PageHeader, Panel, StatusBadge, UploadInput } from "@/components/admin/kit";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { deleteLesson, deleteModule, getContent, saveLesson, saveModule } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/conteudos")({ component: Content });

type Data = Awaited<ReturnType<typeof getContent>>;
type Mod = Data["modules"][number];
type Lesson = Mod["lessons"][number];
type ModForm = { id: string | null; title: string; description: string; position: number; active: boolean };
type LessonForm = { id: string | null; module_id: string; title: string; content: string; video_url: string; video_id: string | null; attachment_url: string; position: number; active: boolean };

function Content() {
  const qc = useQueryClient();
  const fetchContent = useServerFn(getContent);
  const delModule = useServerFn(deleteModule);
  const delLesson = useServerFn(deleteLesson);
  const { data } = useQuery({ queryKey: ["admin-content"], queryFn: () => fetchContent() });
  const [mod, setMod] = useState<ModForm | null>(null);
  const [lesson, setLesson] = useState<LessonForm | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-content"] });
  const delM = useMutation({
    mutationFn: (t: { kind: "module" | "lesson"; id: string }) => (t.kind === "module" ? delModule({ data: { id: t.id } }) : delLesson({ data: { id: t.id } })),
    onSuccess: () => { toast.success("Excluído."); void refresh(); },
  });

  if (!data) return <Loading />;
  const toForm = (l: Lesson): LessonForm => ({ ...l, video_url: l.video_url ?? "", attachment_url: l.attachment_url ?? "" });

  return (
    <>
      <PageHeader title="Conteúdos do treinamento" description="Cadastre e edite módulos e aulas sem alterar código.">
        <Button onClick={() => setMod({ id: null, title: "", description: "", position: data.modules.length + 1, active: true })}><Plus /> Novo módulo</Button>
      </PageHeader>
      <div className="space-y-5">
        {data.modules.map((m) => (
          <Panel
            key={m.id}
            title={`${m.position}. ${m.title}`}
            actions={
              <div className="flex items-center gap-1">
                {!m.active && <StatusBadge status="off" label="Oculto" />}
                <Button variant="ghost" size="icon" aria-label="Editar módulo" onClick={() => setMod(m)}><Pencil /></Button>
                <Button variant="ghost" size="icon" aria-label="Excluir módulo" onClick={() => { if (window.confirm(`Excluir o módulo "${m.title}" e todas as suas aulas?`)) delM.mutate({ kind: "module", id: m.id }); }}><Trash2 /></Button>
              </div>
            }
          >
            <ul className="divide-y divide-border">
              {m.lessons.map((l) => (
                <li key={l.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 py-2.5">
                  <span className="min-w-0 truncate">
                    {l.position}. {l.title} {!l.active && <span className="text-xs text-muted-foreground">(oculta)</span>}
                  </span>
                  <span className="flex">
                    <Button variant="ghost" size="icon" aria-label="Editar aula" onClick={() => setLesson(toForm(l))}><Pencil /></Button>
                    <Button variant="ghost" size="icon" aria-label="Excluir aula" onClick={() => { if (window.confirm(`Excluir a aula "${l.title}"?`)) delM.mutate({ kind: "lesson", id: l.id }); }}><Trash2 /></Button>
                  </span>
                </li>
              ))}
            </ul>
            <Button variant="outline" className="mt-3" onClick={() => setLesson({ id: null, module_id: m.id, title: "", content: "", video_url: "", video_id: null, attachment_url: "", position: m.lessons.length + 1, active: true })}>
              <Plus /> Nova aula
            </Button>
          </Panel>
        ))}
      </div>
      {mod && <ModuleDialog initial={mod} onClose={() => setMod(null)} onSaved={refresh} />}
      {lesson && <LessonDialog initial={lesson} videos={data.videos} onClose={() => setLesson(null)} onSaved={refresh} />}
    </>
  );
}

function ModuleDialog({ initial, onClose, onSaved }: { initial: ModForm; onClose: () => void; onSaved: () => void }) {
  const save = useServerFn(saveModule);
  const [f, setF] = useState(initial);
  const m = useMutation({
    mutationFn: () => save({ data: { id: f.id, title: f.title, description: f.description, position: f.position, active: f.active } }),
    onSuccess: () => { toast.success("Módulo salvo."); onSaved(); onClose(); },
    onError: () => toast.error("Informe o título do módulo."),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{f.id ? "Editar módulo" : "Novo módulo"}</DialogTitle>
          <DialogDescription>Os módulos aparecem no menu do aluno na ordem definida.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <Field label="Título" htmlFor="m-title"><Input id="m-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          <Field label="Descrição" htmlFor="m-desc"><Textarea id="m-desc" rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <Field label="Ordem" htmlFor="m-pos"><Input id="m-pos" type="number" min={0} value={f.position} onChange={(e) => setF({ ...f, position: Number(e.target.value) || 0 })} /></Field>
          <label className="flex items-center gap-3 text-sm font-semibold"><Switch checked={f.active} onCheckedChange={(v) => setF({ ...f, active: v })} /> Visível para os alunos</label>
          <Button onClick={() => m.mutate()} disabled={m.isPending}>Salvar módulo</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LessonDialog({ initial, videos, onClose, onSaved }: { initial: LessonForm; videos: { id: string; title: string }[]; onClose: () => void; onSaved: () => void }) {
  const save = useServerFn(saveLesson);
  const [f, setF] = useState(initial);
  const [preview, setPreview] = useState(false);
  const m = useMutation({
    mutationFn: () => save({ data: f }),
    onSuccess: () => { toast.success("Aula salva."); onSaved(); onClose(); },
    onError: () => toast.error("Informe o título da aula."),
  });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{f.id ? "Editar aula" : "Nova aula"}</DialogTitle>
          <DialogDescription>
            Formatação: ## título, - lista, 1. passo a passo, **negrito**, [texto](https://link), ![imagem](endereço) e &gt; aviso importante.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_7rem]">
            <Field label="Título" htmlFor="l-title"><Input id="l-title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
            <Field label="Ordem" htmlFor="l-pos"><Input id="l-pos" type="number" min={0} value={f.position} onChange={(e) => setF({ ...f, position: Number(e.target.value) || 0 })} /></Field>
          </div>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-sm font-medium">Conteúdo</span>
              <Button type="button" variant="ghost" size="sm" onClick={() => setPreview((p) => !p)}>{preview ? "Editar" : "Pré-visualizar"}</Button>
            </div>
            {preview ? (
              <div className="rounded-xl border border-border p-5"><Markdown source={f.content} /></div>
            ) : (
              <Textarea aria-label="Conteúdo" rows={14} value={f.content} onChange={(e) => setF({ ...f, content: e.target.value })} className="font-mono text-sm" />
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Vídeo da biblioteca"><VideoSelect label="Vídeo da aula" value={f.video_id} onChange={(v) => setF({ ...f, video_id: v })} videos={videos} /></Field>
            <Field label="Ou vídeo externo" htmlFor="l-video"><Input id="l-video" placeholder="https://…" value={f.video_url} onChange={(e) => setF({ ...f, video_url: e.target.value })} /></Field>
          </div>
          <Field label="Material de apoio (PDF)"><UploadInput value={f.attachment_url} onChange={(v) => setF({ ...f, attachment_url: v })} accept="application/pdf" /></Field>
          <Field label="Imagem para usar no conteúdo" hint="Envie a imagem e copie o endereço para dentro do texto: ![descrição](endereço)">
            <UploadInput value="" onChange={(v) => setF((s) => ({ ...s, content: `${s.content}\n\n![imagem](${v})\n` }))} />
          </Field>
          <label className="flex items-center gap-3 text-sm font-semibold"><Switch checked={f.active} onCheckedChange={(v) => setF({ ...f, active: v })} /> Visível para os alunos</label>
          <Button onClick={() => m.mutate()} disabled={m.isPending}>Salvar aula</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
