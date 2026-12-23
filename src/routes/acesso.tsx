import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { AuthShell, fieldClass, FormError } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { login } from "@/lib/public.functions";

export const Route = createFileRoute("/acesso")({
  head: () => ({
    meta: [
      { title: "Área do aluno — GRAVE & GANHE" },
      { name: "description", content: "Entre na sua conta para acessar o treinamento GRAVE & GANHE." },
      { property: "og:title", content: "Área do aluno — GRAVE & GANHE" },
      { property: "og:description", content: "Entre na sua conta para acessar o treinamento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Acesso,
});

function Acesso() {
  const navigate = useNavigate();
  const doLogin = useServerFn(login);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => doLogin({ data: { email, password } }),
    onSuccess: (r) => {
      if (r.ok) void navigate({ to: "/painel" });
      else setError(r.error);
    },
    onError: () => setError("Não foi possível entrar agora. Tente novamente."),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    mutation.mutate();
  };
  return (
    <AuthShell title="Área do aluno" subtitle="Entre com o e-mail e a senha do seu cadastro.">
      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" required className={fieldClass} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="password">Senha</Label>
          <Input id="password" type="password" required className={fieldClass} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <FormError message={error} />
        <Button type="submit" variant="cta" size="xl" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? "Entrando…" : "ENTRAR NA MINHA CONTA"}
        </Button>
        <p className="text-center text-sm">
          <Link to="/recuperar-senha" className="font-semibold text-primary underline underline-offset-4">
            Esqueci minha senha
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}
