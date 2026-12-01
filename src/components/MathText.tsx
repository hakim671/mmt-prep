import katex from "katex";
import { Fragment } from "react";

/** Текст с формулами: $...$ — в строке, $$...$$ — отдельной строкой. Остальное выводится как обычный текст. */
export function MathText({ text, className }: { text: string; className?: string }) {
  const parts = String(text ?? "").split(/(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$)/g);
  return (
    <span className={`whitespace-pre-wrap ${className ?? ""}`}>
      {parts.map((p, i) => {
        const block = p.startsWith("$$") && p.endsWith("$$") && p.length > 4;
        const inline = !block && p.startsWith("$") && p.endsWith("$") && p.length > 2;
        if (!block && !inline) return <Fragment key={i}>{p}</Fragment>;
        const html = katex.renderToString(block ? p.slice(2, -2) : p.slice(1, -1), { throwOnError: false, displayMode: block });
        return <span key={i} dangerouslySetInnerHTML={{ __html: html }} />;
      })}
    </span>
  );
}
