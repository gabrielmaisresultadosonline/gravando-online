import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState, type FormEvent } from "react";
import { z } from "zod";
import { AuthShell, fieldClass, FormError } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getOffer, registerBuyer } from "@/lib/public.functions";
import { sessionId, track } from "@/lib/tracking";
import { formatBRL, passwordProblem } from "@/lib/types";

export const Route = createFileRoute("/cadastro")({
  validateSearch: z.object({ oferta: z.string().optional(), adicional: z.string().optional() }),
  loaderDeps: ({ search }) => ({ oferta: search.oferta, adicional: search.adicional }),
  loader: async ({ deps }) => {
    const offer = deps.oferta ? await getOffer({ data: { slug: deps.oferta } }) : null;
    if (!offer) throw redirect({ to: "/" });
    return { slug: offer.slug, name: offer.name, price_cents: offer.price_cents, upsell: deps.adicional === "1" ? offer.upsell : null };
  },
  head: () => ({
    meta: [
      { title: "Cadastro — GRAVE & GANHE" },
      { name: "description", content: "Crie seu cadastro para continuar para o pagamento do treinamento GRAVE & GANHE." },
      { property: "og:title", content: "Cadastro — GRAVE & GANHE" },
      { property: "og:description", content: "Crie seu cadastro para continuar para o pagamento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Cadastro,
});

function maskPhone(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

function Cadastro() {
  const offer = Route.useLoaderData();
  const navigate = useNavigate();
  const register = useServerFn(registerBuyer);
  const [form, setForm] = useState({ name: "", phone: "", email: "", password: "", confirm: "" });
  const [accepted, setAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [goLogin, setGoLogin] = useState(false);

  useEffect(() => {
    track("SignupStarted", { offer: offer.slug });
  }, [offer.slug]);

  const mutation = useMutation({
    mutationFn: () =>
      register({
        data: { name: form.name, phone: form.phone, email: form.email, password: form.password, offer: offer.slug, addon: !!offer.upsell, session: sessionId(), accepted: true },
      }),
    onSuccess: (r) => {
      if (r.ok) void navigate({ to: "/checkout", search: { pedido: r.orderNumber } });
      else {
        setError(r.error);
        setGoLogin(!!r.goLogin);
      }
    },
    onError: () => setError("Não foi possível concluir o cadastro. Confira os dados e tente novamente."),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setGoLogin(false);
    if (form.name.trim().length < 3) return setError("Informe seu nome completo.");
    if (form.phone.replace(/\D/g, "").length < 10) return setError("Informe o telefone com DDD.");
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return setError("Informe um e-mail válido.");
    const problem = passwordProblem(form.password);
    if (problem) return setError(problem);
    if (form.password !== form.confirm) return setError("As senhas não são iguais.");
    if (!accepted) return setError("Você precisa aceitar os Termos de Uso e a Política de Privacidade.");
    setError(null);
    mutation.mutate();
  };

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: k === "phone" ? maskPhone(e.target.value) : e.target.value }));

  return (
    <AuthShell title="Crie seu cadastro" subtitle="Com estes dados você vai entrar na área de membros depois do pagamento." wide>
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-2xl bg-cream px-5 py-4">
        <span className="min-w-0 text-sm font-semibold">{offer.name}</span>
        <span className={offer.upsell ? "text-sm font-semibold tabular-nums" : "font-display text-xl font-extrabold tabular-nums"}>{formatBRL(offer.price_cents)}</span>
        {offer.upsell && (
          <>
            <span className="min-w-0 text-sm font-semibold">{offer.upsell.name}</span>
            <span className="text-sm font-semibold tabular-nums">+ {formatBRL(offer.upsell.price_cents)}</span>
            <span className="min-w-0 border-t border-border pt-2 text-sm font-bold">Total</span>
            <span className="border-t border-border pt-2 font-display text-xl font-extrabold tabular-nums">{formatBRL(offer.price_cents + offer.upsell.price_cents)}</span>
          </>
        )}
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <Label htmlFor="name">Nome completo</Label>
          <Input id="name" className={fieldClass} autoComplete="name" value={form.name} onChange={set("name")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Telefone com DDD</Label>
          <Input id="phone" className={fieldClass} inputMode="tel" autoComplete="tel" placeholder="(11) 99999-9999" value={form.phone} onChange={set("phone")} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" type="email" className={fieldClass} autoComplete="email" value={form.email} onChange={set("email")} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="password">Senha</Label>
            <Input id="password" type="password" className={fieldClass} autoComplete="new-password" value={form.password} onChange={set("password")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="confirm">Confirmar senha</Label>
            <Input id="confirm" type="password" className={fieldClass} autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Mínimo de 8 caracteres, com letras e números.</p>
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 pt-1">
          <Checkbox id="terms" checked={accepted} onCheckedChange={(v) => setAccepted(v === true)} className="mt-0.5 size-5" />
          <Label htmlFor="terms" className="text-sm leading-snug font-normal">
            Li e aceito os{" "}
            <Link to="/termos-de-uso" target="_blank" className="font-semibold text-primary underline underline-offset-4">Termos de Uso</Link>{" "}
            e a{" "}
            <Link to="/politica-de-privacidade" target="_blank" className="font-semibold text-primary underline underline-offset-4">Política de Privacidade</Link>.
          </Label>
        </div>
        <FormError message={error} />
        {goLogin && (
          <Button asChild variant="outline" className="h-12 w-full rounded-full">
            <Link to="/acesso">Entrar na minha conta</Link>
          </Button>
        )}
        <Button type="submit" variant="cta" size="xl" className="w-full" disabled={mutation.isPending}>
          {mutation.isPending ? "Salvando…" : "CONTINUAR PARA PAGAMENTO"}
        </Button>
      </form>
    </AuthShell>
  );
}
