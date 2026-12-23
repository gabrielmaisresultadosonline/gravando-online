import type { ReactNode } from "react";

// Renderizador simples e seguro para o conteúdo das aulas (sem HTML bruto):
// ## títulos, listas (- e 1.), **negrito**, [links](https://...), ![imagens](url) e > avisos.
function inline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /!\[([^\]]*)\]\((\S+?)\)|\[([^\]]+)\]\((\S+?)\)|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  const safe = (url: string) => /^(https?:\/\/|\/)/.test(url);
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${i++}`;
    if (m[2] !== undefined && safe(m[2])) {
      out.push(<img key={k} src={m[2]} alt={m[1] ?? ""} loading="lazy" className="my-4 w-full rounded-2xl border border-border" />);
    } else if (m[4] !== undefined && safe(m[4])) {
      out.push(
        <a key={k} href={m[4]} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline underline-offset-4">
          {m[3]}
        </a>,
      );
    } else if (m[5] !== undefined) {
      out.push(<strong key={k}>{m[5]}</strong>);
    } else {
      out.push(m[0]);
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ source }: { source: string }) {
  const blocks: ReactNode[] = [];
  const lines = source.replace(/\r/g, "").split("\n");
  let i = 0;
  let n = 0;
  while (i < lines.length) {
    const line = lines[i] ?? "";
    const key = `b${n++}`;
    if (!line.trim()) {
      i++;
    } else if (/^#{1,3}\s/.test(line)) {
      blocks.push(
        <h2 key={key} className="mt-8 mb-3 text-xl font-bold text-foreground first:mt-0 sm:text-2xl">
          {inline(line.replace(/^#{1,3}\s/, ""), key)}
        </h2>,
      );
      i++;
    } else if (/^>\s?/.test(line)) {
      const parts: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i] ?? "")) parts.push((lines[i++] ?? "").replace(/^>\s?/, ""));
      blocks.push(
        <div key={key} className="my-5 rounded-2xl border border-warning/40 bg-warning/10 px-5 py-4 text-[15px] font-medium text-foreground">
          {inline(parts.join(" "), key)}
        </div>,
      );
    } else if (/^[-*]\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s/.test(lines[i] ?? "")) items.push((lines[i++] ?? "").replace(/^[-*]\s/, ""));
      blocks.push(
        <ul key={key} className="my-4 list-disc space-y-2 pl-6 marker:text-primary">
          {items.map((it, j) => (
            <li key={j}>{inline(it, `${key}-${j}`)}</li>
          ))}
        </ul>,
      );
    } else if (/^\d+\.\s/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i] ?? "")) items.push((lines[i++] ?? "").replace(/^\d+\.\s/, ""));
      blocks.push(
        <ol key={key} className="my-4 space-y-3">
          {items.map((it, j) => (
            <li key={j} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
              <span className="flex size-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{j + 1}</span>
              <span className="pt-0.5">{inline(it, `${key}-${j}`)}</span>
            </li>
          ))}
        </ol>,
      );
    } else {
      const parts: string[] = [];
      while (i < lines.length && (lines[i] ?? "").trim() && !/^(#{1,3}\s|>\s?|[-*]\s|\d+\.\s)/.test(lines[i] ?? "")) parts.push(lines[i++] ?? "");
      blocks.push(
        <p key={key} className="my-4 leading-relaxed">
          {inline(parts.join(" "), key)}
        </p>,
      );
    }
  }
  return <div className="text-base text-foreground/90">{blocks}</div>;
}
