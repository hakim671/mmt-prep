"use client";

import { MathText } from "./MathText";

export type Q = {
  id: string;
  type: string;
  stem: string;
  options: unknown;
  imageUrl: string | null;
  imageMode?: string;
  difficulty: number;
  targetSeconds: number;
};

const LETTERS = ["A", "B", "C", "D"];

type Props = {
  q: Q;
  value: unknown;
  onChange: (v: unknown) => void;
  disabled?: boolean;
  /** После проверки: правильный ответ и ответ ученика для подсветки */
  reveal?: { correctAnswer: unknown } | null;
  placeholder?: string;
};

/** Отображение вопроса в формате ММТ: выбор ответа (A–D), соответствие (A–D ↔ 1–5), открытый ответ (целое число). */
export function QuestionView({ q, value, onChange, disabled, reveal, placeholder }: Props) {
  const full = q.imageMode === "FULL" && !!q.imageUrl;
  return (
    <div className="space-y-4">
      {!full && <div className="text-lg leading-relaxed"><MathText text={q.stem} /></div>}
      {q.imageUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- статичные картинки задач из сборника
        <img src={q.imageUrl} alt="" className={`rounded-lg border border-line bg-white ${full ? "w-full max-w-2xl" : "max-h-80"}`} />
      )}
      {q.type === "SINGLE" && (full
        ? <LetterButtons value={value} onChange={onChange} disabled={disabled} reveal={reveal} />
        : <Single q={q} value={value} onChange={onChange} disabled={disabled} reveal={reveal} />)}
      {q.type === "MATCHING" && <Matching q={q} value={value} onChange={onChange} disabled={disabled} reveal={reveal} />}
      {q.type === "OPEN" && (
        <div className="max-w-xs">
          <input
            inputMode="numeric"
            className={`input text-xl font-semibold tracking-widest ${reveal ? (String(value) === String(reveal.correctAnswer) ? "border-ok" : "border-bad") : ""}`}
            value={typeof value === "string" ? value : ""}
            onChange={(e) => onChange(e.target.value.replace(/[^\d]/g, "").slice(0, 8))}
            disabled={disabled}
            placeholder={placeholder}
          />
        </div>
      )}
    </div>
  );
}

/** Ответ на задачу-картинку: варианты A–D напечатаны на картинке, здесь только выбор буквы. */
function LetterButtons({ value, onChange, disabled, reveal }: Omit<Props, "q">) {
  return (
    <div className="flex flex-wrap gap-3">
      {LETTERS.map((l, i) => {
        const selected = value === i;
        const isCorrect = reveal && Number(reveal.correctAnswer) === i;
        const isWrongPick = reveal && selected && !isCorrect;
        return (
          <button
            key={l}
            type="button"
            disabled={disabled}
            onClick={() => onChange(i)}
            className={`h-14 w-14 rounded-2xl border-2 text-xl font-bold transition ${
              isCorrect ? "border-ok bg-ok text-white" : isWrongPick ? "border-bad bg-bad text-white" : selected ? "border-primary bg-primary text-white" : "border-line bg-card hover:bg-bg"
            }`}
          >
            {l}
          </button>
        );
      })}
    </div>
  );
}

function Single({ q, value, onChange, disabled, reveal }: Props) {
  const opts = (Array.isArray(q.options) ? q.options : []) as string[];
  return (
    <div className="grid gap-2">
      {opts.map((o, i) => {
        const selected = value === i;
        const isCorrect = reveal && Number(reveal.correctAnswer) === i;
        const isWrongPick = reveal && selected && !isCorrect;
        return (
          <button
            key={i}
            type="button"
            disabled={disabled}
            onClick={() => onChange(i)}
            className={`flex items-start gap-3 rounded-xl border px-4 py-3 text-left transition ${
              isCorrect ? "border-ok bg-ok/10" : isWrongPick ? "border-bad bg-bad/10" : selected ? "border-primary bg-primary/5" : "border-line bg-card hover:bg-bg"
            }`}
          >
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${selected ? "border-primary bg-primary text-white" : "border-line"}`}>
              {LETTERS[i]}
            </span>
            <span className="pt-0.5"><MathText text={o} /></span>
          </button>
        );
      })}
    </div>
  );
}

function Matching({ q, value, onChange, disabled, reveal }: Props) {
  const full = q.imageMode === "FULL";
  const o = (q.options ?? {}) as { left?: string[]; right?: string[] };
  // Для задачи-картинки тексты колонок на картинке, нужна только сетка 4 × 5
  const left = full ? ["", "", "", ""] : o.left ?? [];
  const right = full ? ["", "", "", "", ""] : o.right ?? [];
  const cur = Array.isArray(value) ? (value as (number | null)[]) : left.map(() => null);
  const key = reveal && Array.isArray(reveal.correctAnswer) ? (reveal.correctAnswer as number[]) : null;
  return (
    <div className="space-y-3">
      <div className={`grid gap-3 sm:grid-cols-2 ${full ? "hidden" : ""}`}>
        <ul className="space-y-2">
          {left.map((l, i) => (
            <li key={i} className="rounded-xl border border-line bg-card px-3 py-2"><b>{LETTERS[i]})</b> <MathText text={l} /></li>
          ))}
        </ul>
        <ul className="space-y-2">
          {right.map((r, i) => (
            <li key={i} className="rounded-xl border border-line bg-bg px-3 py-2"><b>{i + 1})</b> <MathText text={r} /></li>
          ))}
        </ul>
      </div>
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead>
            <tr><th></th>{right.map((_, j) => <th key={j} className="px-2 py-1">{j + 1}</th>)}</tr>
          </thead>
          <tbody>
            {left.map((_, i) => (
              <tr key={i}>
                <td className="pr-2 font-bold">{LETTERS[i]}</td>
                {right.map((_, j) => {
                  const picked = cur[i] === j;
                  const ok = key && key[i] === j;
                  const bad = key && picked && !ok;
                  return (
                    <td key={j} className="px-1 py-1">
                      <button
                        type="button"
                        disabled={disabled}
                        aria-label={`${LETTERS[i]}-${j + 1}`}
                        onClick={() => { const n = [...cur]; n[i] = picked ? null : j; onChange(n); }}
                        className={`h-8 w-8 rounded-full border ${ok ? "border-ok bg-ok text-white" : bad ? "border-bad bg-bad text-white" : picked ? "border-primary bg-primary" : "border-line bg-card hover:bg-bg"}`}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function formatAnswer(type: string, ans: unknown) {
  if (ans === null || ans === undefined) return "—";
  if (type === "SINGLE") return LETTERS[Number(ans)] ?? "—";
  if (type === "MATCHING" && Array.isArray(ans)) return ans.map((r, i) => `${LETTERS[i]}–${r === null ? "?" : Number(r) + 1}`).join(", ");
  return String(ans);
}
