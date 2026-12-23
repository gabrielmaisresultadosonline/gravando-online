import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { PairsEditor, VideoSelect } from "@/components/admin/editors";
import { Field, Loading, PageHeader, Panel, UploadInput } from "@/components/admin/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { getSiteSettings, listProducts, saveProduct, saveSiteSetting } from "@/lib/admin.functions";
import type { HomeSettings } from "@/lib/types";

export const Route = createFileRoute("/admin/paginas")({ component: Pages });

type Product = Awaited<ReturnType<typeof listProducts>>[number];
type Videos = { id: string; title: string }[];

function Pages() {
  const fetchSettings = useServerFn(getSiteSettings);
  const fetchProducts = useServerFn(listProducts);
  const settings = useQuery({ queryKey: ["admin-site"], queryFn: () => fetchSettings() });
  const products = useQuery({ queryKey: ["admin-products"], queryFn: () => fetchProducts() });
  if (!settings.data || !products.data) return <Loading />;
  return (
    <>
      <PageHeader title="Páginas de vendas" description="Textos, vídeo e botões da página inicial e de cada oferta. As mudanças valem na hora." />
      <Tabs defaultValue="home">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="home">Página inicial</TabsTrigger>
          {products.data.map((p) => (
            <TabsTrigger key={p.id} value={p.id}>/{p.slug}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="home">
          <HomeEditor initial={settings.data.home} videos={settings.data.videos} offers={products.data} />
        </TabsContent>
        {products.data.map((p) => (
          <TabsContent key={p.id} value={p.id}>
            <OfferPageEditor product={p} videos={settings.data.videos} />
          </TabsContent>
        ))}
      </Tabs>
    </>
  );
}

function VideoFields<T extends { external_video_url: string; cover_url: string; show_controls: boolean; cta_delay_seconds: number }>({
  value,
  set,
  videoId,
  setVideoId,
  videos,
  delayLabel,
}: {
  value: T;
  set: (patch: Partial<T>) => void;
  videoId: string | null;
  setVideoId: (v: string | null) => void;
  videos: Videos;
  delayLabel: string;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Vídeo da biblioteca" hint="Envie vídeos em VSL e vídeos. Só aparecem os que já foram processados.">
        <VideoSelect label="Vídeo da biblioteca" value={videoId} onChange={setVideoId} videos={videos} />
      </Field>
      <Field label="Ou endereço de vídeo externo" hint="YouTube, Vimeo ou arquivo MP4. Usado quando não há vídeo da biblioteca.">
        <Input value={value.external_video_url} onChange={(e) => set({ external_video_url: e.target.value } as Partial<T>)} placeholder="https://…" />
      </Field>
      <Field label="Imagem de capa do vídeo" hint="Opcional. Sem capa, usa a miniatura gerada automaticamente.">
        <UploadInput value={value.cover_url} onChange={(v) => set({ cover_url: v } as Partial<T>)} />
      </Field>
      <Field label={delayLabel} hint="Em segundos, contados a partir do início do vídeo. Use 0 para mostrar na hora.">
        <Input type="number" min={0} value={value.cta_delay_seconds} onChange={(e) => set({ cta_delay_seconds: Math.max(0, Number(e.target.value) || 0) } as Partial<T>)} />
      </Field>
      <label className="flex items-center gap-3 text-sm font-semibold">
        <Switch checked={value.show_controls} onCheckedChange={(v) => set({ show_controls: v } as Partial<T>)} /> Exibir controles do player
      </label>
    </div>
  );
}

function HomeEditor({ initial, videos, offers }: { initial: HomeSettings; videos: Videos; offers: Product[] }) {
  const qc = useQueryClient();
  const save = useServerFn(saveSiteSetting);
  const [v, setV] = useState(initial);
  const set = (patch: Partial<HomeSettings>) => setV((s) => ({ ...s, ...patch }));
  const mutation = useMutation({
    mutationFn: () => save({ data: { key: "home", value: v } }),
    onSuccess: async (r) => {
      if (!r.ok) return void toast.error(r.error);
      await qc.invalidateQueries({ queryKey: ["admin-site"] });
      toast.success("Página inicial salva.");
    },
    onError: () => toast.error("Confira os campos obrigatórios."),
  });
  return (
    <div className="space-y-5">
      <Panel title="Primeira tela">
        <div className="space-y-4">
          <p className="rounded-xl bg-warning/15 px-4 py-3 text-sm font-medium">A primeira tela não deve mencionar dinheiro, ganhos, renda ou preços.</p>
          <Field label="Texto principal"><Textarea rows={2} value={v.hero_title} onChange={(e) => set({ hero_title: e.target.value })} /></Field>
          <Field label="Texto complementar"><Textarea rows={2} value={v.hero_subtitle} onChange={(e) => set({ hero_subtitle: e.target.value })} /></Field>
          <Field label="Texto do botão"><Input value={v.hero_button} onChange={(e) => set({ hero_button: e.target.value })} /></Field>
        </div>
      </Panel>
      <Panel title="Vídeo de apresentação (formato stories, vertical)">
        <div className="mb-4">
          <Field label="Título acima do vídeo"><Input value={v.video_title} onChange={(e) => set({ video_title: e.target.value })} /></Field>
        </div>
        <VideoFields value={v} set={set} videoId={v.video_id} setVideoId={(id) => set({ video_id: id })} videos={videos} delayLabel="Tempo para mostrar o conteúdo abaixo do vídeo" />
      </Panel>
      <Panel title="Conteúdo abaixo do vídeo">
        <div className="space-y-4">
          <label className="flex items-center gap-3 text-sm font-semibold">
            <Switch checked={v.show_content_below} onCheckedChange={(c) => set({ show_content_below: c })} /> Exibir o conteúdo abaixo do vídeo
          </label>
          <Field label="Título"><Input value={v.content_title} onChange={(e) => set({ content_title: e.target.value })} /></Field>
          <Field label="Descrição"><Textarea rows={3} value={v.content_description} onChange={(e) => set({ content_description: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Texto do botão de compra"><Input value={v.cta_button} onChange={(e) => set({ cta_button: e.target.value })} /></Field>
            <Field label="O botão leva para a oferta">
              <Select value={v.cta_offer} onValueChange={(o) => set({ cta_offer: o })}>
                <SelectTrigger aria-label="Oferta do botão"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {offers.map((o) => (
                    <SelectItem key={o.slug} value={o.slug}>/{o.slug}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </div>
        </div>
      </Panel>
      <Button size="lg" onClick={() => mutation.mutate()} disabled={mutation.isPending}>Salvar página inicial</Button>
    </div>
  );
}

function OfferPageEditor({ product, videos }: { product: Product; videos: Videos }) {
  const qc = useQueryClient();
  const save = useServerFn(saveProduct);
  const [page, setPage] = useState(product.page);
  const [videoId, setVideoId] = useState(product.video_id);
  const set = (patch: Partial<typeof page>) => setPage((s) => ({ ...s, ...patch }));
  const mutation = useMutation({
    mutationFn: () =>
      save({
        data: {
          id: product.id,
          name: product.name,
          description: product.description,
          price_cents: product.price_cents,
          active: product.active,
          video_id: videoId,
          page: { ...page, faq: page.faq.filter((f) => f.q.trim() && f.a.trim()), testimonials: page.testimonials.filter((t) => t.name.trim() && t.text.trim()) },
        },
      }),
    onSuccess: async (r) => {
      if (!r.ok) return void toast.error(r.error);
      await qc.invalidateQueries({ queryKey: ["admin-products"] });
      toast.success("Página salva.");
    },
    onError: () => toast.error("Confira os campos da página."),
  });
  return (
    <div className="space-y-5">
      <Panel title="Textos">
        <div className="space-y-4">
          <Field label="Título"><Textarea rows={2} value={page.headline} onChange={(e) => set({ headline: e.target.value })} /></Field>
          <Field label="Subtítulo"><Textarea rows={2} value={page.subheadline} onChange={(e) => set({ subheadline: e.target.value })} /></Field>
          <Field label="Texto de apresentação"><Textarea rows={4} value={page.presentation} onChange={(e) => set({ presentation: e.target.value })} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Texto do botão"><Input value={page.button_text} onChange={(e) => set({ button_text: e.target.value })} /></Field>
            <Field label="Imagem da página"><UploadInput value={page.image_url} onChange={(v) => set({ image_url: v })} /></Field>
          </div>
          <Field label="Descrição da oferta"><Textarea rows={2} value={page.offer_description} onChange={(e) => set({ offer_description: e.target.value })} /></Field>
          <Field label="Informações de garantia"><Textarea rows={2} value={page.guarantee} onChange={(e) => set({ guarantee: e.target.value })} /></Field>
        </div>
      </Panel>
      <Panel title="Vídeo VSL desta página">
        <VideoFields value={page} set={set} videoId={videoId} setVideoId={setVideoId} videos={videos} delayLabel="Tempo para mostrar o botão de compra" />
      </Panel>
      <Panel title="Depoimentos autorizados">
        <PairsEditor items={page.testimonials} onChange={(t) => set({ testimonials: t })} first="name" second="text" firstLabel="Nome" secondLabel="Depoimento" addLabel="Adicionar depoimento" />
      </Panel>
      <Panel title="Perguntas frequentes">
        <PairsEditor items={page.faq} onChange={(f) => set({ faq: f })} first="q" second="a" firstLabel="Pergunta" secondLabel="Resposta" addLabel="Adicionar pergunta" />
      </Panel>
      <Button size="lg" onClick={() => mutation.mutate()} disabled={mutation.isPending}>Salvar página /{product.slug}</Button>
    </div>
  );
}
