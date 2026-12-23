import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { z } from "zod";
import { AuthShell, fieldClass, FormError } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { resetPassword } from "@/lib/public.functions";
import { passwordProblem } from "@/lib/types";

export const Route = createFileRoute("/redefinir-senha")({
  validateSearch: z.object({ token: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Nova senha — GRAVE & GANHE" },
      { name: "description", content: "Crie uma nova senha para a sua conta." },
      { property: "og:title", content: "Nova senha — GRAVE & GANHE" },
      { property: "og:description", content: "Crie uma nova senha para a sua conta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const { token } = Route.useSearch();
  const reset = useServerFn(resetPassword);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const mutation = useMutation({
    mutationFn: () => reset({ data: { token: token ?? "", password } }),
    onSuccess: (r) => (r.ok ? setDone(true) : setError(r.error ?? "Não foi possível alterar a senha.")),
    onError: () => setError("Este link é inválido. Peça uma nova recuperação."),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password);
    if (problem) return setError(problem);
    if (password !== confirm) return setError("As senhas não são iguais.");
    setError(null);
    mutation.mutate();
  };
  return (
    <AuthShell title="Criar nova senha">
      {done ? (
        <div className="space-y-5">
          <p className="rounded-2xl bg-primary-soft px-5 py-4 font-medium">Senha alterada com sucesso.</p>
          <Button asChild variant="cta" size="xl" className="w-full">
            <Link to="/acesso">ENTRAR NA MINHA CONTA</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="password">Nova senha</Label>
            <Input id="password" type="password" className={fieldClass} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirmar nova senha</Label>
            <Input id="confirm" type="password" className={fieldClass} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </div>
          <FormError message={error} />
          <Button type="submit" variant="cta" size="xl" className="w-full" disabled={mutation.isPending}>
            SALVAR NOVA SENHA
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
