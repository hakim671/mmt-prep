"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { QuestionView, type Q } from "@/components/QuestionView";
import type { Dict } from "@/lib/i18n";

type Item = { order: number; answer: unknown; subject: string; question: Q };

const isAnswered = (v: unknown) =>
  v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.every((x) => x === null));

const clock = () => Date.now();

export function ExamRunner({ examId, kind, deadline, items, t }: { examId: string; kind: string; deadline: number; items: Item[]; t: Dict }) {
  const router = useRouter();
  const [answers, setAnswers] = useState<unknown[]>(() => items.map((i) => i.answer));
  const [idx, setIdx] = useState(0);
  const [now, setNow] = useState(clock);
  const [confirming, setConfirming] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const spent = useRef<number[]>(items.map(() => 0));
  const shownAt = useRef(0);
  const dirty = useRef<Set<number>>(new Set());

  const save = useCallback(
    async (i: number) => {
      if (!dirty.current.has(i)) return;
      dirty.current.delete(i);
      await fetch(`/api/exam/${examId}/answer`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ order: items[i].order, answer: answers[i], timeMs: spent.current[i] }),
      }).catch(() => dirty.current.add(i));
    },
    [answers, examId, items],
  );

  const track = (i: number) => {
    const t0 = clock();
    if (shownAt.current) spent.current[i] += t0 - shownAt.current;
    shownAt.current = t0;
  };

  const finish = useCallback(async () => {
    setFinishing(true);
    track(idx);
    dirty.current.add(idx);
    await Promise.all(items.map((_, i) => save(i)));
    await fetch(`/api/exam/${examId}/finish`, { method: "POST" });
    router.replace(`/exam/${examId}/result`);
  }, [examId, idx, items, router, save]);

  const finishRef = useRef(finish);
  useEffect(() => { finishRef.current = finish; }, [finish]);

  useEffect(() => {
    shownAt.current = clock();
    let done = false;
    const timer = setInterval(() => {
      const t0 = clock();
      setNow(t0);
      if (t0 >= deadline && !done) { done = true; void finishRef.current(); }
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  const left = Math.max(0, deadline - now);

  const go = (j: number) => {
    track(idx);
    dirty.current.add(idx);
    void save(idx);
    setIdx(Math.max(0, Math.min(items.length - 1, j)));
  };

  if (!items.length) return <p className="card">{t.noQuestions}</p>;
  const item = items[idx];
  const mm = Math.floor(left / 60000);
  const ss = Math.floor((left % 60000) / 1000);
  const answeredCount = answers.filter(isAnswered).length;

  return (
    <div className="space-y-4">
      <div className="sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-card/95 px-4 py-2 backdrop-blur">
        <div className="font-semibold">{kind === "DIAGNOSTIC" ? t.diagTitle : kind === "FULL" ? t.mmtTitle : t.checkinTitle}</div>
        <div className={`font-mono text-lg ${left < 5 * 60000 ? "text-bad" : ""}`} aria-label={t.timeLeft}>
          {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
        </div>
        <div className="text-sm text-muted">{answeredCount}/{items.length} {t.answered}</div>
      </div>

      <div className="flex flex-wrap gap-1">
        {items.map((it, i) => (
          <button
            key={it.order}
            onClick={() => go(i)}
            className={`h-8 w-8 rounded-lg border text-xs ${i === idx ? "border-primary bg-primary text-white" : isAnswered(answers[i]) ? "border-primary/40 bg-primary/10" : "border-line bg-card"}`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div className="card space-y-4">
        <div className="flex justify-between text-sm text-muted">
          <span>{t.question} {idx + 1} {t.of} {items.length}</span>
          <span className="badge">{item.subject}</span>
        </div>
        <QuestionView
          key={item.order}
          q={item.question}
          value={answers[idx]}
          placeholder={t.enterNumber}
          onChange={(v) => {
            setAnswers((a) => { const n = [...a]; n[idx] = v; return n; });
            dirty.current.add(idx);
          }}
        />
      </div>

      <div className="flex flex-wrap justify-between gap-2">
        <button className="btn" onClick={() => go(idx - 1)} disabled={idx === 0}>← {t.back}</button>
        {idx < items.length - 1 ? (
          <button className="btn-primary" onClick={() => go(idx + 1)}>{t.next} →</button>
        ) : null}
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-2">
        {confirming ? (
          <>
            <span className="text-sm">{items.length - answeredCount} {t.unanswered}</span>
            <div className="flex gap-2">
              <button className="btn" onClick={() => setConfirming(false)}>{t.cancel}</button>
              <button className="btn-primary" disabled={finishing} onClick={finish}>{t.confirmFinish}</button>
            </div>
          </>
        ) : (
          <button className="btn-danger ml-auto" onClick={() => setConfirming(true)}>{t.finishExam}</button>
        )}
      </div>
    </div>
  );
}
