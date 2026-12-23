import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { fieldClass, FormError } from "@/components/site/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword, updateAccount } from "@/lib/student.functions";
import { passwordProblem } from "@/lib/types";
import { courseQuery } from "@/lib/queries";

export const Route = createFileRoute("/painel/conta")({ component: Account });

function Account() {
  const { data } = useSuspenseQuery(courseQuery);
  const qc = useQueryClient();
  const save = useServerFn(updateAccount);
  const change = useServerFn(changePassword);
  const [name, setName] = useState(data.user.name);
  const [phone, setPhone] = useState(data.user.phone ?? "");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState<string | null>(null);

  const profile = useMutation({
    mutationFn: () => save({ data: { name, phone } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["course"] });
      toast.success("Dados atualizados.");
    },
    onError: () => toast.error("Confira os dados e tente novamente."),
  });
  const password = useMutation({
    mutationFn: () => change({ data: { current, next } }),
    onSuccess: (r) => {
      if (!r.ok) return setError(r.error ?? "Não foi possível alterar a senha.");
      setCurrent("");
      setNext("");
      toast.success("Senha alterada.");
    },
    onError: () => setError("Não foi possível alterar a senha."),
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold sm:text-3xl">Minha conta</h1>
      <form
        className="space-y-4 rounded-3xl border border-border bg-background p-6 sm:p-8"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          profile.mutate();
        }}
      >
        <h2 className="text-lg font-bold">Meus dados</h2>
        <div className="space-y-1.5">
          <Label htmlFor="email">E-mail</Label>
          <Input id="email" className={fieldClass} value={data.user.email} disabled />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="name">Nome completo</Label>
          <Input id="name" className={fieldClass} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="phone">Telefone</Label>
          <Input id="phone" className={fieldClass} inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <Button type="submit" className="h-12 rounded-full px-8 font-bold" disabled={profile.isPending}>Salvar dados</Button>
      </form>

      <form
        className="space-y-4 rounded-3xl border border-border bg-background p-6 sm:p-8"
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          const problem = passwordProblem(next);
          if (problem) return setError(problem);
          setError(null);
          password.mutate();
        }}
      >
        <h2 className="text-lg font-bold">Alterar senha</h2>
        <div className="space-y-1.5">
          <Label htmlFor="current">Senha atual</Label>
          <Input id="current" type="password" className={fieldClass} autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="next">Nova senha</Label>
          <Input id="next" type="password" className={fieldClass} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </div>
        <FormError message={error} />
        <Button type="submit" className="h-12 rounded-full px-8 font-bold" disabled={password.isPending}>Alterar senha</Button>
      </form>
    </div>
  );
}
