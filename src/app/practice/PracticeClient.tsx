"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { MathText } from "@/components/MathText";
import { QuestionView, formatAnswer, type Q } from "@/components/QuestionView";
import type { Dict, Lang } from "@/lib/i18n";

type Next =
  | { kind: "redirect"; to: string }
  | { kind: "empty"; topicId: string | null }
  | {
      kind: "question";
      mode: "PRACTICE" | "REVIEW";
      question: Q;
      topic: { id: string; code: string; hasTheory: boolean; nameTg: string; nameRu: string; subjectTg: string; subjectRu: string; status: string; difficulty: number };
      stats: { size: number; count: number; correct: number; accuracy: number };
      transition: boolean;
      completed: boolean;
    };

type Result = {
  correct: boolean;
  correctAnswer: unknown;
  explanation: string | null;
  masteredNow: boolean;
  reactivated: boolean;
  completedNow: boolean;
};

const now = () => Date.now();

export function PracticeClient({ subject, t, lang, threshold }: { subject: string; t: Dict; lang: Lang; threshold: number }) {
  const router = useRouter();
  const [data, setData] = useState<Next | null>(null);
  const [value, setValue] = useState<unknown>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const shownAt = useRef(0);

  // Состояние меняется только после ответа сервера — безопасно вызывать из эффекта
  const fetchNext = useCallback(async () => {
    try {
      const res = await fetch(`/api/practice/next?subject=${encodeURIComponent(subject)}`, { cache: "no-store" });
      const json = (await res.json()) as Next;
      if (json.kind === "redirect") { router.replace(json.to); return; }
      setData(json);
      setValue(null);
      setResult(null);
      setError(false);
      shownAt.current = now();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }, [router, subject]);

  const load = () => { setBusy(true); void fetchNext(); };

  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set only after the awaited fetch
  useEffect(() => { void fetchNext(); }, [fetchNext]);

  const check = async () => {
    if (!data || data.kind !== "question") return;
    setBusy(true);
    try {
      const res = await fetch("/api/practice/answer", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ questionId: data.question.id, answer: value, timeMs: now() - shownAt.current, mode: data.mode }),
      });
      if (res.status === 409) { router.refresh(); return; }
      setResult((await res.json()) as Result);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  if (error) return <div className="card text-bad">Error. <button className="btn" onClick={load}>↻</button></div>;
  if (!data) return <div className="card animate-pulse text-muted">…</div>;
  if (data.kind === "empty") return <div className="card">{t.noQuestions}</div>;
  if (data.kind !== "question") return null;

  const { topic, stats, question } = data;
  const name = lang === "ru" ? topic.nameRu : topic.nameTg;
  const subjectName = lang === "ru" ? topic.subjectRu : topic.subjectTg;
  const hasAnswer = value !== null && value !== "" && !(Array.isArray(value) && value.some((x) => x === null));
  const need = Math.floor(stats.size * threshold) + 1;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {data.completed && (
        <div className="card border-ok/40 bg-ok/5"><b>{t.completedTitle}</b> {t.completedText}</div>
      )}
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="badge">{subjectName}</span>
          {data.mode === "REVIEW" && <span className="badge border-warn/40 text-warn">{t.review}</span>}
          {data.transition && data.mode === "PRACTICE" && <span className="badge border-primary/40 text-primary">{t.newTopic}</span>}
          <span className="badge">{t.level}: {t.levels[topic.difficulty]}</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="font-semibold">{t.topic}: {name}</div>
          {topic.hasTheory && <a href={`/theory/${topic.code}`} target="_blank" rel="noopener" className="text-sm text-primary hover:underline">📖 {t.readTheory}</a>}
        </div>
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span>{t.accuracyLast} {stats.size} {t.tasks}: {stats.correct}/{stats.count}</span>
            <span>{t.mastered}: ≥ {need}/{stats.size}</span>
          </div>
          <div className="relative h-2.5 rounded-full bg-bg">
            <div className="h-2.5 rounded-full bg-primary transition-all" style={{ width: `${(stats.correct / stats.size) * 100}%` }} />
            <div className="absolute top-[-3px] h-4 w-0.5 bg-ok" style={{ left: `${(need / stats.size) * 100}%` }} />
          </div>
        </div>
      </div>

      <div className="card">
        <QuestionView
          key={question.id}
          q={question}
          value={value}
          onChange={setValue}
          disabled={!!result}
          reveal={result && !result.correct ? { correctAnswer: result.correctAnswer } : null}
          placeholder={t.enterNumber}
        />
      </div>

      {result && (
        <div className={`card space-y-2 ${result.correct ? "border-ok/40 bg-ok/5" : "border-bad/40 bg-bad/5"}`}>
          {result.correct ? (
            <div className="text-lg font-semibold text-ok">{t.correct}</div>
          ) : (
            <>
              <div className="text-lg font-semibold text-bad">{t.wrong}</div>
              <div>{t.correctAnswerIs}: <b>{formatAnswer(question.type, result.correctAnswer)}</b></div>
              <div className="rounded-xl bg-card p-3">
                <div className="mb-1 text-sm font-medium text-muted">{t.explanation}</div>
                {result.explanation ? <MathText text={result.explanation} /> : <span className="text-muted">{t.noExplanation}</span>}
              </div>
            </>
          )}
          {result.masteredNow && <div className="rounded-xl bg-ok/10 p-3 font-medium text-ok">🏆 {t.masteredMsg}</div>}
          {result.completedNow && <div className="rounded-xl bg-ok/10 p-3 font-medium text-ok">🎓 {t.completedTitle}</div>}
        </div>
      )}

      <div className="flex justify-end">
        {result ? (
          <button className="btn-primary text-base" onClick={load} disabled={busy} autoFocus>{t.nextQuestion} →</button>
        ) : (
          <button className="btn-primary text-base" onClick={check} disabled={busy || !hasAnswer}>{t.check}</button>
        )}
      </div>
    </div>
  );
}
