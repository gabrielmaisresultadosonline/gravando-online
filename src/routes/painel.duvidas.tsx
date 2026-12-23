import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { getMemberFaq } from "@/lib/student.functions";

const faqQuery = queryOptions({ queryKey: ["member-faq"], queryFn: () => getMemberFaq() });

export const Route = createFileRoute("/painel/duvidas")({
  loader: ({ context }) => context.queryClient.ensureQueryData(faqQuery),
  component: Faq,
  errorComponent: () => <p className="rounded-3xl bg-background p-8 text-center">Não foi possível carregar as dúvidas.</p>,
  notFoundComponent: () => <p className="rounded-3xl bg-background p-8 text-center">Página não encontrada.</p>,
});

function Faq() {
  const { data } = useSuspenseQuery(faqQuery);
  return (
    <div>
      <h1 className="text-2xl font-extrabold sm:text-3xl">Dúvidas frequentes</h1>
      <Accordion type="single" collapsible className="mt-6 rounded-3xl border border-border bg-background px-6">
        {data.map((f, i) => (
          <AccordionItem key={i} value={`f${i}`}>
            <AccordionTrigger className="text-left text-base font-semibold">{f.q}</AccordionTrigger>
            <AccordionContent className="text-base text-muted-foreground">{f.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
