import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, CircleHelp, Globe, Home, LogOut, Menu, UserRound } from "lucide-react";
import { useState } from "react";
import { Brand } from "@/components/site/Brand";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getMe, logout } from "@/lib/public.functions";
import { courseQuery } from "@/lib/queries";
import { formatBRL } from "@/lib/types";


export const Route = createFileRoute("/painel")({
  beforeLoad: async () => {
    const me = await getMe();
    if (!me) throw redirect({ to: "/acesso" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(courseQuery),
  head: () => ({ meta: [{ title: "Meu treinamento — GRAVE & GANHE" }, { name: "robots", content: "noindex" }] }),
  component: PainelLayout,
});

const linkClass =
  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-foreground/80 hover:bg-accent hover:text-accent-foreground data-[status=active]:bg-primary data-[status=active]:text-primary-foreground";

function PainelLayout() {
  const { data } = useSuspenseQuery(courseQuery);
  const navigate = useNavigate();
  const doLogout = useServerFn(logout);
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const exit = async () => {
    await doLogout();
    void navigate({ to: "/acesso" });
  };

  const nav = (
    <nav className="flex flex-col gap-1" aria-label="Menu do aluno">
      <Link to="/painel" activeOptions={{ exact: true }} className={linkClass} onClick={close}>
        <Home className="size-4 shrink-0" /> Início
      </Link>
      {data.modules.map((m) => (
        <Link key={m.id} to="/painel/curso" search={{ modulo: m.id }} className={linkClass} activeOptions={{ includeSearch: true }} onClick={close}>
          <BookOpen className="size-4 shrink-0" /> <span className="min-w-0">{m.title}</span>
        </Link>
      ))}
      <Link to="/painel/plataformas" className={linkClass} onClick={close}>
        <Globe className="size-4 shrink-0" /> Plataformas
      </Link>
      <Link to="/painel/duvidas" className={linkClass} onClick={close}>
        <CircleHelp className="size-4 shrink-0" /> Dúvidas frequentes
      </Link>
      <Link to="/painel/conta" className={linkClass} onClick={close}>
        <UserRound className="size-4 shrink-0" /> Minha conta
      </Link>
      <button type="button" onClick={() => void exit()} className={linkClass}>
        <LogOut className="size-4 shrink-0" /> Sair
      </button>
    </nav>
  );

  return (
    <div className="min-h-screen bg-cream md:grid md:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-6 overflow-y-auto border-r border-border bg-background p-5 md:flex">
        <Brand />
        {nav}
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background px-4 py-3 md:hidden">
          <Brand />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon-lg" aria-label="Abrir menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 overflow-y-auto p-5">
              <SheetTitle className="mb-4">Menu</SheetTitle>
              {nav}
            </SheetContent>
          </Sheet>
        </header>
        <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-8 sm:py-10">
          {data.access ? (
            <Outlet />
          ) : (
            <div className="rounded-3xl border border-border bg-background p-7 text-center shadow-soft">
              <h1 className="text-2xl font-extrabold">Olá, {data.user.name.split(" ")[0]}!</h1>
              <p className="mx-auto mt-3 max-w-md text-muted-foreground">
                {data.user.status === "suspended"
                  ? "Seu acesso está suspenso. Fale com o suporte."
                  : "Você precisa concluir o pagamento para liberar o treinamento. O acesso é liberado automaticamente após a confirmação."}
              </p>
              {data.pending && (
                <>
                  <p className="mt-5 text-sm font-semibold">
                    {data.pending.product_name} · {formatBRL(data.pending.amount_cents)}
                  </p>
                  <Button asChild variant="cta" size="xl" className="mt-5">
                    <Link to="/checkout" search={{ pedido: data.pending.order_number }}>CONCLUIR PAGAMENTO</Link>
                  </Button>
                  <p className="mt-4 text-sm">
                    <Link to="/pagamento-pendente" search={{ pedido: data.pending.order_number }} className="font-semibold text-primary underline underline-offset-4">
                      Já paguei, atualizar situação
                    </Link>
                  </p>
                </>
              )}
              {!data.pending && data.user.status !== "suspended" && (
                <Button asChild variant="cta" size="xl" className="mt-6">
                  <Link to="/">VER AS OFERTAS</Link>
                </Button>
              )}
              <p className="mt-6">
                <button type="button" onClick={() => void exit()} className="text-sm font-semibold text-muted-foreground underline underline-offset-4">
                  Sair da conta
                </button>
              </p>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
