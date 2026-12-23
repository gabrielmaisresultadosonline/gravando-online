import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

/** Editor de listas de dois campos (perguntas frequentes e depoimentos). */
export function PairsEditor<A extends string, B extends string>({
  items,
  onChange,
  first,
  second,
  firstLabel,
  secondLabel,
  addLabel,
}: {
  items: Record<A | B, string>[];
  onChange: (items: Record<A | B, string>[]) => void;
  first: A;
  second: B;
  firstLabel: string;
  secondLabel: string;
  addLabel: string;
}) {
  const update = (i: number, key: A | B, value: string) => onChange(items.map((it, j) => (j === i ? { ...it, [key]: value } : it)));
  return (
    <div className="space-y-3">
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-xl border border-border p-3">
          <div className="space-y-2">
            <Input aria-label={`${firstLabel} ${i + 1}`} placeholder={firstLabel} value={it[first]} onChange={(e) => update(i, first, e.target.value)} />
            <Textarea aria-label={`${secondLabel} ${i + 1}`} placeholder={secondLabel} rows={2} value={it[second]} onChange={(e) => update(i, second, e.target.value)} />
          </div>
          <Button type="button" variant="ghost" size="icon" aria-label="Remover" onClick={() => onChange(items.filter((_, j) => j !== i))}>
            <Trash2 />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" onClick={() => onChange([...items, { [first]: "", [second]: "" } as Record<A | B, string>])}>
        <Plus /> {addLabel}
      </Button>
    </div>
  );
}

export function VideoSelect({ value, onChange, videos, label }: { value: string | null; onChange: (v: string | null) => void; videos: { id: string; title: string }[]; label: string }) {
  return (
    <Select value={value ?? "none"} onValueChange={(v) => onChange(v === "none" ? null : v)}>
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="none">Nenhum vídeo da biblioteca</SelectItem>
        {videos.map((v) => (
          <SelectItem key={v.id} value={v.id}>
            {v.title}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
