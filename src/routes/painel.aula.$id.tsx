import { queryOptions, useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, type ErrorComponentProps } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowRight, CheckCircle2, FileText } from "lucide-react";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { VideoPlayer } from "@/components/VideoPlayer";
import { getLesson, setLessonDone } from "@/lib/student.functions";

const lessonQuery = (id: string) =>
  queryOptions({
    queryKey: ["lesson", id],
    queryFn: async () => {
      const lesson = await getLesson({ data: { id } });
      if (!lesson) throw notFound();
      return lesson;
    },
  });

export const Route = createFileRoute("/painel/aula/$id")({
  loader: ({ context, params }) => {
    if (!/^[0-9a-f-]{36}$/.test(params.id)) throw notFound();
    return context.queryClient.ensureQueryData(lessonQuery(params.id));
  },
  component: Lesson,
  notFoundComponent: () => (
    <div className="rounded-3xl bg-background p-8 text-center">
      <h1 className="text-xl font-bold">Aula não encontrada</h1>
      <Link to="/painel/curso" className="mt-4 inline-block font-semibold text-primary underline underline-offset-4">Voltar para o treinamento</Link>
    </div>
  ),
  errorComponent: ({ error }: ErrorComponentProps) => (
    <div className="rounded-3xl bg-background p-8 text-center">
      <h1 className="text-xl font-bold">Não foi possível abrir esta aula</h1>
      <p className="mt-2 text-sm text-muted-foreground">{error instanceof Error && error.message.includes("ACESSO") ? "Seu acesso ainda não está liberado." : "Tente novamente em instantes."}</p>
      <Link to="/painel" className="mt-4 inline-block font-semibold text-primary underline underline-offset-4">Voltar ao início</Link>
    </div>
  ),
});

function Lesson() {
  const { id } = Route.useParams();
  const { data: lesson } = useSuspenseQuery(lessonQuery(id));
  const qc = useQueryClient();
  const mark = useServerFn(setLessonDone);
  const mutation = useMutation({
    mutationFn: (done: boolean) => mark({ data: { id, done } }),
    onSuccess: async () => {
      await Promise.all([qc.invalidateQueries({ queryKey: ["lesson", id] }), qc.invalidateQueries({ queryKey: ["course"] })]);
    },
  });
  return (
    <article className="space-y-6">
      <div>
        <p className="text-sm font-bold tracking-wide text-primary uppercase">{lesson.moduleTitle}</p>
        <h1 className="mt-1 text-2xl font-extrabold text-balance sm:text-4xl">{lesson.title}</h1>
      </div>
      {lesson.video && <VideoPlayer key={lesson.video.url} video={lesson.video} />}
      <div className="rounded-3xl border border-border bg-background p-6 sm:p-9">
        <Markdown source={lesson.content} />
        {lesson.attachmentUrl && (
          <a href={lesson.attachmentUrl} target="_blank" rel="noopener noreferrer" className="mt-6 inline-flex items-center gap-2 rounded-full border border-border px-5 py-3 font-semibold hover:border-primary">
            <FileText className="size-5 text-primary" /> Abrir material de apoio
          </a>
        )}
      </div>
      <Button
        variant={lesson.done ? "outline" : "cta"}
        size="xl"
        className="w-full rounded-full"
        disabled={mutation.isPending}
        onClick={() => mutation.mutate(!lesson.done)}
      >
        <CheckCircle2 className="size-5!" /> {lesson.done ? "Aula concluída — desmarcar" : "MARCAR COMO CONCLUÍDA"}
      </Button>
      <div className="grid grid-cols-2 gap-3">
        {lesson.prevId ? (
          <Button asChild variant="outline" className="h-12 rounded-full">
            <Link to="/painel/aula/$id" params={{ id: lesson.prevId }}><ArrowLeft /> Anterior</Link>
          </Button>
        ) : (
          <span />
        )}
        {lesson.nextId && (
          <Button asChild variant="outline" className="h-12 rounded-full">
            <Link to="/painel/aula/$id" params={{ id: lesson.nextId }}>Próxima <ArrowRight /></Link>
          </Button>
        )}
      </div>
    </article>
  );
}
