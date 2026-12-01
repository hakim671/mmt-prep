import Link from "next/link";
import type { Question, Topic } from "@prisma/client";
import { MathText } from "./MathText";
import { parseJSON } from "@/lib/grading";

const L = ["A", "B", "C", "D"];

/** Вопрос с ответом и объяснением — для админа. */
export function AdminQuestionCard({ q, children }: { q: Question & { topic: Topic }; children?: React.ReactNode }) {
  const options = parseJSON<unknown>(q.options, []);
  const answer = parseJSON<unknown>(q.answer, null);
  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="badge">{q.topic.nameRu}</span>
        <span className="badge">{q.type}</span>
        <span className="badge">{q.lang}</span>
        <span className="badge">сложн. {q.difficulty}</span>
        <span className={`badge ${q.source === "GENERATED" ? "border-primary/40 text-primary" : ""}`}>{q.source === "GENERATED" ? "AI" : "ММТ"}</span>
        <span className="badge">{q.status}</span>
        {q.sourceRef && <span className="text-muted">{q.sourceRef}</span>}
        <Link href={`/admin/questions/${q.id}`} className="ml-auto text-primary">Редактировать</Link>
      </div>
      {q.reviewNote && <p className="rounded-lg bg-warn/10 p-2 text-sm text-warn">{q.reviewNote}</p>}
      <div className="text-base"><MathText text={q.stem} /></div>
      {q.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- статичные картинки задач
        <img src={q.imageUrl} alt="" className={`rounded border border-line bg-white ${q.imageMode === "FULL" ? "w-full max-w-2xl" : "max-h-60"}`} />
      )}
      {q.imageMode === "FULL" && <p className="text-xs text-muted">Ученик видит только картинку. Текст ниже извлечён из PDF автоматически и нужен для поиска и генерации.</p>}
      {q.type === "SINGLE" && Array.isArray(options) && (
        <ul className="space-y-1 text-sm">
          {(options as string[]).map((o, i) => (
            <li key={i} className={i === Number(answer) ? "font-semibold text-ok" : ""}>{L[i]}) <MathText text={o} /></li>
          ))}
        </ul>
      )}
      {q.type === "MATCHING" && (() => {
        const o = options as { left?: string[]; right?: string[] };
        const a = (Array.isArray(answer) ? answer : []) as number[];
        return (
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <ul>{(o.left ?? []).map((l, i) => <li key={i}>{L[i]}) <MathText text={l} /> <b className="text-ok">→ {a[i] + 1}</b></li>)}</ul>
            <ul>{(o.right ?? []).map((r, i) => <li key={i}>{i + 1}) <MathText text={r} /></li>)}</ul>
          </div>
        );
      })()}
      {q.type === "OPEN" && <div className="text-sm">Ответ: <b className="text-ok">{String(answer)}</b></div>}
      <div className="rounded-xl bg-bg p-3 text-sm">
        <div className="mb-1 text-xs text-muted">Объяснение · {q.explanationStatus}</div>
        {q.explanation ? <MathText text={q.explanation} /> : <span className="text-muted">нет</span>}
      </div>
      {children}
    </div>
  );
}
