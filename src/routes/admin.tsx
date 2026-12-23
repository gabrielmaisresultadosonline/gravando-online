import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  BarChart3, BookOpen, ClipboardList, CreditCard, FileText, Globe, LayoutDashboard, LogOut, Menu, PlugZap, ScrollText,
  Settings, ShieldCheck, ShoppingCart, Tag, UserPlus, Users, Video,
} from "lucide-react";
import { useState, type FormEvent } from "react";
import { Loading } from "@/components/admin/kit";
import { AuthShell, fieldClass, FormError } from "@/components/site/AuthShell";
import { Brand } from "@/components/site/Brand";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { getAdminState, setupFirstAdmin } from "@/lib/admin.functions";
import { login, logout } from "@/lib/public.functions";
import { changePassword } from "@/lib/student.functions";
import { passwordProblem } from "@/lib/types";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Administração — GRAVE & GANHE" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: AdminLayout,
});

const MENU = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/admin/alunos", label: "Alunos", icon: Users },
  { to: "/admin/cadastros", label: "Cadastros", icon: UserPlus },
  { to: "/admin/pedidos", label: "Pedidos", icon: ShoppingCart },
  { to: "/admin/pagamentos", label: "Pagamentos", icon: CreditCard },
  { to: "/admin/ofertas", label: "Ofertas e preços", icon: Tag },
  { to: "/admin/paginas", label: "Páginas de vendas", icon: FileText },
  { to: "/admin/videos", label: "VSL e vídeos", icon: Video },
  { to: "/admin/conteudos", label: "Conteúdos do treinamento", icon: BookOpen },
  { to: "/admin/plataformas", label: "Plataformas cadastradas", icon: Globe },
  { to: "/admin/integracoes", label: "Pixels e integrações", icon: PlugZap },
  { to: "/admin/relatorios", label: "Relatórios", icon: BarChart3 },
  { to: "/admin/logs", label: "Logs do sistema", icon: ScrollText },
  { to: "/admin/configuracoes", label: "Configurações", icon: Settings },
  { to: "/admin/seguranca", label: "Segurança", icon: ShieldCheck },
] as const;

const linkClass =
  "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold text-foreground/80 hover:bg-accent hover:text-accent-foreground data-[status=active]:bg-primary data-[status=active]:text-primary-foreground";

function AdminLayout() {
  const qc = useQueryClient();
  const fetchState = useServerFn(getAdminState);
  const doLogout = useServerFn(logout);
  const { data, isLoading } = useQuery({ queryKey: ["admin-state"], queryFn: () => fetchState() });
  const [open, setOpen] = useState(false);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-state"] });

  if (isLoading || !data) {
    return (
      <div className="min-h-screen bg-cream">
        <Loading />
      </div>
    );
  }
  if (!data.admin) return data.canSetup ? <SetupForm onDone={refresh} /> : <LoginForm onDone={refresh} />;
  if (data.admin.mustChange) return <ForceChange onDone={refresh} />;

  const nav = (
    <nav className="flex flex-col gap-0.5" aria-label="Menu administrativo">
      {MENU.map((m) => (
        <Link key={m.to} to={m.to} className={linkClass} activeOptions={{ exact: "exact" in m }} onClick={() => setOpen(false)}>
          <m.icon className="size-4 shrink-0" /> {m.label}
        </Link>
      ))}
      <button
        type="button"
        className={linkClass}
        onClick={async () => {
          await doLogout();
          qc.clear();
          void refresh();
        }}
      >
        <LogOut className="size-4 shrink-0" /> Sair
      </button>
    </nav>
  );

  return (
    <div className="min-h-screen bg-cream lg:grid lg:grid-cols-[16.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col gap-5 overflow-y-auto border-r border-border bg-background p-4 lg:flex">
        <Brand />
        {nav}
      </aside>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background px-4 py-3 lg:hidden">
          <Brand />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon-lg" aria-label="Abrir menu">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-72 overflow-y-auto p-4">
              <SheetTitle className="mb-3">Administração</SheetTitle>
              {nav}
            </SheetContent>
          </Sheet>
        </header>
        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 sm:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function LoginForm({ onDone }: { onDone: () => void }) {
  const doLogin = useServerFn(login);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => doLogin({ data: { email, password, admin: true } }),
    onSuccess: (r) => (r.ok ? onDone() : setError(r.error)),
    onError: () => setError("Não foi possível entrar agora."),
  });
  return (
    <AuthShell title="Administração" subtitle="Acesso restrito.">
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          setError(null);
          mutation.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" required className={fieldClass} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Senha</Label>
          <Input id="password" type="password" required className={fieldClass} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <FormError message={error} />
        <Button type="submit" variant="cta" size="xl" className="w-full" disabled={mutation.isPending}>
          ENTRAR
        </Button>
      </form>
    </AuthShell>
  );
}

function SetupForm({ onDone }: { onDone: () => void }) {
  const setup = useServerFn(setupFirstAdmin);
  const [email, setEmail] = useState("mro@gmail.com");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => setup({ data: { email, password } }),
    onSuccess: (r) => (r.ok ? onDone() : setError(r.error ?? "Não foi possível criar.")),
    onError: () => setError("Confira os dados."),
  });
  return (
    <AuthShell title="Criar administrador da prévia" subtitle="Este passo aparece só nesta prévia de edição. Na VPS, o administrador é criado pelo instalador.">
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          const problem = passwordProblem(password);
          if (problem) return setError(problem);
          setError(null);
          mutation.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" required className={fieldClass} value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Senha</Label>
          <Input id="password" type="password" required className={fieldClass} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <FormError message={error} />
        <Button type="submit" variant="cta" size="xl" className="w-full" disabled={mutation.isPending}>
          CRIAR E ENTRAR
        </Button>
      </form>
    </AuthShell>
  );
}

function ForceChange({ onDone }: { onDone: () => void }) {
  const change = useServerFn(changePassword);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => change({ data: { current, next } }),
    onSuccess: (r) => (r.ok ? onDone() : setError(r.error ?? "Não foi possível alterar.")),
    onError: () => setError("Não foi possível alterar."),
  });
  return (
    <AuthShell title="Troque a senha inicial" subtitle="Por segurança, crie uma nova senha antes de continuar.">
      <form
        className="space-y-4"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          const problem = passwordProblem(next);
          if (problem) return setError(problem);
          setError(null);
          mutation.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="current">Senha inicial</Label>
          <Input id="current" type="password" className={fieldClass} value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="next">Nova senha</Label>
          <Input id="next" type="password" className={fieldClass} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <FormError message={error} />
        <Button type="submit" variant="cta" size="xl" className="w-full" disabled={mutation.isPending}>
          SALVAR NOVA SENHA
        </Button>
      </form>
    </AuthShell>
  );
}
