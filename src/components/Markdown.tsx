import katex from "katex";
import { parseCourse, type Card } from "@/lib/lessons";
import { Fragment, type ReactNode } from "react";

/**
 * Небольшой рендер Markdown для теории (без внешних зависимостей):
 * заголовки #..###, абзацы, списки (- и 1.), таблицы |..|, цитаты > (блок «Запомни»), ---,
 * **жирный**, *курсив*, `код`, формулы $...$ и $$...$$ (KaTeX),
 * а также блоки уроков :::quiz / :::input / :::steps (см. src/lib/lessons.ts). Здесь они показываются
 * статично (режим «конспект»): вопрос, варианты и ответ под спойлером.
 */
export function Markdown({ text, answerLabel = "Ответ" }: { text: string; answerLabel?: string }) {
  return <div className="theory space-y-3 leading-relaxed">{blocks(text.replace(/\r\n?/g, "\n"), answerLabel)}</div>;
}

function tex(src: string, display: boolean, key: number) {
  const html = katex.renderToString(src, { throwOnError: false, displayMode: display, strict: "ignore" });
  return display
    ? <div key={key} className="overflow-x-auto" dangerouslySetInnerHTML={{ __html: html }} />
    : <span key={key} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Строчная разметка: формулы → код → жирный → курсив. */
function inline(s: string): ReactNode[] {
  return s.split(/(\$[^$\n]+?\$)/g).map((part, i) => {
    if (part.length > 2 && part.startsWith("$") && part.endsWith("$")) return tex(part.slice(1, -1), false, i);
    return (
      <Fragment key={i}>
        {part.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g).map((x, j) => {
          if (x.startsWith("`") && x.endsWith("`") && x.length > 2) return <code key={j} className="rounded bg-bg px-1 font-mono text-[0.92em]">{x.slice(1, -1)}</code>;
          if (x.startsWith("**") && x.endsWith("**") && x.length > 4) return <strong key={j}>{x.slice(2, -2)}</strong>;
          if (x.startsWith("*") && x.endsWith("*") && x.length > 2) return <em key={j}>{x.slice(1, -1)}</em>;
          return x;
        })}
      </Fragment>
    );
  });
}

const isTableRow = (l: string) => /^\s*\|.*\|\s*$/.test(l);
const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
const LIST = /^\s*([-*]|\d+[.)])\s+/;

function blocks(src: string, ans: string): ReactNode[] {
  const lines = src.split("\n");
  const out: ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    const k = out.length;
    if (!t) { i++; continue; }

    // $$ … $$ на нескольких строках
    if (t.startsWith("$$")) {
      const buf = [t.slice(2)];
      if (!(t.length > 4 && t.endsWith("$$"))) {
        i++;
        while (i < lines.length && !lines[i].trim().endsWith("$$")) buf.push(lines[i++]);
        if (i < lines.length) buf.push(lines[i].trim());
      }
      const body = buf.join("\n").replace(/\$\$\s*$/, "");
      out.push(tex(body, true, k));
      i++;
      continue;
    }
    const fence = /^:::(quiz|input|steps)\s*$/.exec(t);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") body.push(lines[i++]);
      i++;
      out.push(<StaticCard key={k} card={parseCard(fence[1], body)} ans={ans} />);
      continue;
    }
    const h = /^(#{1,4})\s+(.*)$/.exec(t);
    if (h) {
      const cls = ["", "text-2xl font-bold mt-2", "text-xl font-bold mt-6 border-b border-line pb-1", "text-lg font-semibold mt-4", "font-semibold mt-3"][h[1].length];
      const Tag = (["h1", "h1", "h2", "h3", "h4"] as const)[h[1].length];
      out.push(<Tag key={k} className={cls}>{inline(h[2])}</Tag>);
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,})$/.test(t)) { out.push(<hr key={k} className="my-4 border-line" />); i++; continue; }

    if (t.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) buf.push(lines[i++].trim().replace(/^>\s?/, ""));
      out.push(<div key={k} className="rounded-xl border-l-4 border-primary bg-primary/5 px-4 py-3">{blocks(buf.join("\n"), ans)}</div>);
      continue;
    }
    if (isTableRow(line)) {
      const rows: string[][] = [];
      while (i < lines.length && isTableRow(lines[i])) {
        const c = cells(lines[i++]);
        if (!c.every((x) => /^:?-{2,}:?$/.test(x))) rows.push(c);
      }
      const [head, ...body] = rows;
      out.push(
        <div key={k} className="overflow-x-auto">
          <table className="tbl rounded-xl border border-line">
            <thead><tr>{head.map((c, j) => <th key={j} className="bg-bg">{inline(c)}</th>)}</tr></thead>
            <tbody>{body.map((r, j) => <tr key={j}>{r.map((c, n) => <td key={n}>{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    if (LIST.test(line)) {
      const ordered = /^\s*\d/.test(line);
      const items: string[][] = [];
      while (i < lines.length && (LIST.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
        if (LIST.test(lines[i]) && !/^\s{2,}/.test(lines[i])) items.push([lines[i].replace(LIST, "")]);
        else items[items.length - 1].push(lines[i].replace(/^\s{2,}/, ""));
        i++;
      }
      const Tag = ordered ? "ol" : "ul";
      out.push(
        <Tag key={k} className={`space-y-1 pl-6 ${ordered ? "list-decimal" : "list-disc"}`}>
          {items.map((it, j) => (
            <li key={j}>{it.length === 1 ? inline(it[0]) : <>{inline(it[0])}<div className="mt-1">{blocks(it.slice(1).join("\n"), ans)}</div></>}</li>
          ))}
        </Tag>,
      );
      continue;
    }
    // абзац: строки до пустой строки или до начала другого блока
    const buf: string[] = [];
    while (i < lines.length) {
      const l = lines[i];
      const lt = l.trim();
      if (buf.length && (!lt || /^(#{1,4}\s|>|\$\$|-{3,}$)/.test(lt) || isTableRow(l) || LIST.test(l))) break;
      buf.push(lt);
      i++;
    }
    out.push(<p key={k}>{inline(buf.join(" "))}</p>);
  }
  return out;
}

/** Разбор одного блока ::: тем же парсером, что и в уроках. */
function parseCard(kind: string, body: string[]): Card {
  return parseCourse(["## x", `:::${kind}`, ...body, ":::"].join("\n")).lessons[0].cards[0];
}

const LETTERS = "ABCDEF";

function StaticCard({ card, ans }: { card: Card; ans: string }) {
  if (card.kind === "text") return <>{blocks(card.md, ans)}</>;
  if (card.kind === "steps") {
    return (
      <div className="rounded-xl border border-line bg-bg/60 px-4 py-3 space-y-2">
        {blocks(card.md, ans)}
        <ol className="list-decimal space-y-2 pl-6">{card.steps.map((s, j) => <li key={j}>{blocks(s, ans)}</li>)}</ol>
      </div>
    );
  }
  const answer = card.kind === "quiz"
    ? <>{LETTERS[card.correct]}) {inline(card.options[card.correct] ?? "")}</>
    : inline(card.answers[0] ?? "");
  return (
    <div className="rounded-xl border border-primary/30 px-4 py-3 space-y-2">
      <div className="font-medium">❓ {blocks(card.q, ans)}</div>
      {card.kind === "quiz" && (
        <ul className="space-y-1 pl-1">{card.options.map((o, j) => <li key={j}><b>{LETTERS[j]})</b> {inline(o)}</li>)}</ul>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer text-primary">{ans}</summary>
        <div className="mt-2 space-y-2"><p className="font-semibold text-ok">✓ {answer}</p>{card.why && blocks(card.why, ans)}</div>
      </details>
    </div>
  );
}
