import { createFileRoute } from "@tanstack/react-router";
import { Mail, MessageCircle } from "lucide-react";
import { LegalPage, legalHead } from "@/components/site/LegalPage";
import { getPublicConfig } from "@/lib/public.functions";

export const Route = createFileRoute("/contato")({
  loader: () => getPublicConfig(),
  head: () => legalHead("Contato", "Fale com o suporte do treinamento GRAVE & GANHE."),
  component: Contact,
});

function Contact() {
  const cfg = Route.useLoaderData();
  const wa = cfg.contactWhatsapp.replace(/\D/g, "");
  return (
    <LegalPage title="Contato">
      <p>Precisa de ajuda com o seu acesso, pagamento ou com o treinamento? Fale com a gente.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {cfg.contactEmail && (
          <a href={`mailto:${cfg.contactEmail}`} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border p-5 hover:border-primary">
            <Mail className="size-6 text-primary" />
            <span className="min-w-0 truncate font-semibold">{cfg.contactEmail}</span>
          </a>
        )}
        {wa && (
          <a href={`https://wa.me/${wa.startsWith("55") ? wa : `55${wa}`}`} target="_blank" rel="noopener noreferrer" className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border p-5 hover:border-primary">
            <MessageCircle className="size-6 text-primary" />
            <span className="font-semibold">WhatsApp</span>
          </a>
        )}
      </div>
      {!cfg.contactEmail && !wa && <p className="rounded-2xl bg-cream p-5">Os canais de atendimento serão publicados aqui em breve.</p>}
    </LegalPage>
  );
}
