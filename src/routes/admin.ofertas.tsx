import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { Field, Loading, PageHeader, Panel } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { listProducts, saveProduct } from "@/lib/admin.functions";

export const Route = createFileRoute("/admin/ofertas")({ component: Offers });

type Product = Awaited<ReturnType<typeof listProducts>>[number];

function Offers() {
  const list = useServerFn(listProducts);
  const { data } = useQuery({ queryKey: ["admin-products"], queryFn: () => list() });
  return (
    <>
      <PageHeader title="Ofertas e preços" description="O preço cobrado é sempre o definido aqui, nunca o que o navegador envia." />
      {!data ? <Loading /> : <div className="grid gap-5 lg:grid-cols-3">{data.map((p) => <OfferCard key={p.id} product={p} />)}</div>}
    </>
  );
}

function OfferCard({ product }: { product: Product }) {
  const qc = useQueryClient();
  const save = useServerFn(saveProduct);
  const [name, setName] = useState(product.name);
  const [description, setDescription] = useState(product.description);
  const [price, setPrice] = useState((product.price_cents / 100).toFixed(2).replace(".", ","));
  const [active, setActive] = useState(product.active);
  const mutation = useMutation({
    mutationFn: () => {
      const cents = Math.round(Number(price.replace(/\./g, "").replace(",", ".")) * 100);
      if (!Number.isFinite(cents) || cents < 100) throw new Error("Informe um preço válido (mínimo R$ 1,00).");
      return save({ data: { id: product.id, name, description, price_cents: cents, active, video_id: product.video_id, page: product.page } });
    },
    onSuccess: async (r) => {
      if (!r.ok) return void toast.error(r.error);
      await qc.invalidateQueries({ queryKey: ["admin-products"] });
      toast.success("Oferta salva.");
    },
    onError: (e) => toast.error(e.message.startsWith("Informe") ? e.message : "Confira os dados da oferta."),
  });
  return (
    <Panel title={`/${product.slug}`} actions={<Switch checked={active} onCheckedChange={setActive} aria-label="Oferta ativa" />}>
      <div className="space-y-4">
        <p className="text-sm font-semibold">{active ? "Oferta ativa" : "Oferta desativada (a página sai do ar)"}</p>
        <Field label="Nome do produto" htmlFor={`n-${product.id}`}>
          <Input id={`n-${product.id}`} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Preço (R$)" htmlFor={`p-${product.id}`}>
          <Input id={`p-${product.id}`} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <Field label="Descrição interna" htmlFor={`d-${product.id}`}>
          <Textarea id={`d-${product.id}`} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>Salvar oferta</Button>
      </div>
    </Panel>
  );
}
