import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("size-9", className)} aria-hidden="true">
      <rect width="64" height="64" rx="16" className="fill-primary" />
      <circle cx="32" cy="32" r="17" fill="none" className="stroke-primary-foreground" strokeWidth="5" />
      <circle cx="32" cy="32" r="7.5" className="fill-primary-foreground" />
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn("inline-flex items-center gap-2.5", className)} aria-label="GRAVE & GANHE — página inicial">
      <BrandMark />
      <span className="font-display text-lg font-extrabold tracking-tight text-foreground">
        GRAVE <span className="text-primary">&amp;</span> GANHE
      </span>
    </Link>
  );
}

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-cream">
      <div className="mx-auto flex max-w-5xl flex-col items-center gap-4 px-5 py-10 text-center text-sm text-muted-foreground">
        <Brand />
        <p className="max-w-2xl">
          Este é um treinamento educacional. Não garantimos ganhos nem a disponibilidade de projetos: os resultados dependem de
          cada plataforma, do seu país e do seu perfil.
        </p>
        <nav className="flex flex-wrap justify-center gap-x-6 gap-y-2 font-medium text-foreground">
          <Link to="/termos-de-uso" className="hover:text-primary">Termos de Uso</Link>
          <Link to="/politica-de-privacidade" className="hover:text-primary">Política de Privacidade</Link>
          <Link to="/contato" className="hover:text-primary">Contato</Link>
          <Link to="/acesso" className="hover:text-primary">Área do aluno</Link>
        </nav>
        <p>© {new Date().getFullYear()} GRAVE &amp; GANHE. Todos os direitos reservados.</p>
      </div>
    </footer>
  );
}
