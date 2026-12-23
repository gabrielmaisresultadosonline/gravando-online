import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { AuthShell, fieldClass, FormError } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { requestPasswordReset } from "@/lib/public.functions";

export const Route = createFileRoute("/recuperar-senha")({
  head: () => ({
    meta: [
      { title: "Recuperar senha — GRAVE & GANHE" },
      { name: "description", content: "Recupere o acesso à sua conta do treinamento GRAVE & GANHE." },
      { property: "og:title", content: "Recuperar senha — GRAVE & GANHE" },
      { property: "og:description", content: "Recupere o acesso à sua conta." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Recover,
});

function Recover() {
  const request = useServerFn(requestPasswordReset);
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const mutation = useMutation({
    mutationFn: () => request({ data: { email } }),
    onSuccess: () => setSent(true),
    onError: () => setError("Informe um e-mail válido."),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    mutation.mutate();
  };
  return (
    <AuthShell title="Recuperar senha" subtitle="Informe o e-mail do seu cadastro para receber o link de recuperação.">
      {sent ? (
        <div className="space-y-5">
          <p className="rounded-2xl bg-primary-soft px-5 py-4 font-medium">
            Se este e-mail estiver cadastrado, você receberá em instantes um link para criar uma nova senha. Confira também a caixa de spam.
          </p>
          <Button asChild variant="outline" className="h-12 w-full rounded-full">
            <Link to="/acesso">Voltar para o login</Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-mail</Label>
            <Input id="email" type="email" required className={fieldClass} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <FormError message={error} />
          <Button type="submit" variant="cta" size="xl" className="w-full" disabled={mutation.isPending}>
            {mutation.isPending ? "Enviando…" : "RECUPERAR ACESSO"}
          </Button>
          <p className="text-center text-sm">
            <Link to="/acesso" className="font-semibold text-primary underline underline-offset-4">Voltar para o login</Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
