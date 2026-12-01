"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Markdown } from "@/components/Markdown";
import { checkInput, type Card } from "@/lib/lessons";
import { completeLessonAction } from "@/app/actions/theory";
import type { Dict } from "@/lib/i18n";

type Feedback = { ok: boolean; title: string };
type Saved = Awaited<ReturnType<typeof completeLessonAction>>;

const LETTERS = "ABCDEF";
const isQuestion = (c: Card) => c.kind === "quiz" || c.kind === "input";

/**
 * Урок в стиле Duolingo: карточки по одной, полоса прогресса сверху, кнопка внизу.
 * Неверно отвеченный вопрос показывает объяснение и возвращается в конец очереди,
 * урок заканчивается, когда на все вопросы дан верный ответ.
 */
export function LessonPlayer(props: {
  code: string; lesson: number; lessonLang: string; title: string; topicName: string; cards: Card[];
  pathHref: string; nextHref: string; nextLabel: string; t: Dict;
}) {
  const { cards, t } = props;
  const router = useRouter();
  const [queue, setQueue] = useState<number[]>(() => cards.map((_, i) => i));
  const [pos, setPos] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [revealed, setRevealed] = useState(0);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [missed, setMissed] = useState<Set<number>>(new Set()); // вопросы, где была хотя бы одна ошибка
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [finished, setFinished] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [saveError, setSaveError] = useState(false);
  const started = useRef(Date.now());
  const topRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const idx = queue[pos];
  const card = cards[idx];
  const questionCount = useMemo(() => cards.filter(isQuestion).length, [cards]);

  const save = useCallback(async () => {
    setSaveError(false);
    try {
      setSaved(await completeLessonAction(props.code, props.lesson, mistakes, props.lessonLang));
      router.refresh();
    } catch {
      setSaveError(true);
    }
  }, [props.code, props.lesson, props.lessonLang, mistakes, router]);

  useEffect(() => { if (finished && !saved) void save(); }, [finished]); // eslint-disable-line react-hooks/exhaustive-deps

  const advance = useCallback(() => {
    setFeedback(null);
    setChoice(null);
    setText("");
    setRevealed(0);
    if (pos + 1 >= queue.length) setFinished(true);
    else setPos(pos + 1);
    topRef.current?.scrollIntoView({ block: "start" });
  }, [pos, queue.length]);

  useEffect(() => { if (card?.kind === "input" && !feedback) inputRef.current?.focus(); }, [pos, card?.kind, feedback]);

  const check = useCallback(() => {
    if (!card || feedback) return;
    let ok = false;
    if (card.kind === "quiz") { if (choice === null) return; ok = choice === card.correct; }
    else if (card.kind === "input") { if (!text.trim()) return; ok = checkInput(text, card.answers); }
    else return;
    if (ok) {
      const c = combo + 1;
      setCombo(c);
      setBestCombo((b) => Math.max(b, c));
      setFeedback({ ok, title: t.correctTitles[Math.floor(Math.random() * t.correctTitles.length)] });
    } else {
      setCombo(0);
      setMistakes((m) => m + 1);
      setMissed((s) => new Set(s).add(idx));
      setQueue((q) => [...q, idx]); // вернуть вопрос в конец урока
      setFeedback({ ok, title: t.wrongTitle });
    }
  }, [card, feedback, choice, text, combo, idx, t]);

  // Главная кнопка внизу: «Проверить», «Следующий шаг» или «Дальше»
  const main = useMemo(() => {
    if (!card) return null;
    if (feedback || card.kind === "text") return { label: t.nextBtn, run: advance, disabled: false };
    if (card.kind === "steps") {
      return revealed < card.steps.length
        ? { label: `${t.showStep} (${revealed + 1}/${card.steps.length})`, run: () => setRevealed((r) => r + 1), disabled: false }
        : { label: t.nextBtn, run: advance, disabled: false };
    }
    const empty = card.kind === "quiz" ? choice === null : !text.trim();
    return { label: t.checkBtn, run: check, disabled: empty };
  }, [card, feedback, revealed, choice, text, advance, check, t]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (finished || !main) return;
      if (e.key === "Enter" && !main.disabled) { e.preventDefault(); main.run(); return; }
      if (card?.kind === "quiz" && !feedback && /^[1-6]$/.test(e.key)) {
        const k = Number(e.key) - 1;
        if (k < card.options.length) setChoice(k);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [main, card, feedback, finished]);

  const exit = () => {
    if (pos === 0 || finished || window.confirm(t.exitConfirm)) router.push(props.pathHref);
  };

  // ---------- экран результата ----------
  if (finished) {
    const firstTry = questionCount - missed.size;
    const accuracy = questionCount ? Math.round((100 * firstTry) / questionCount) : 100;
    const minutes = Math.max(1, Math.round((Date.now() - started.current) / 60000));
    return (
      <div className="mx-auto max-w-xl space-y-5 py-6 text-center">
        <div className="text-7xl">{mistakes === 0 ? "🏆" : "🎉"}</div>
        <h1 className="h1">{props.lesson === 0 ? t.finalComplete : t.lessonComplete}</h1>
        {mistakes === 0 && <p className="font-semibold text-ok">{t.perfectRun}</p>}
        <div className="grid grid-cols-3 gap-3">
          <Stat color="border-warn text-warn" label="XP" value={saved ? `+${saved.earned}` : "…"} />
          <Stat color="border-ok text-ok" label={t.accuracy} value={`${accuracy}%`} />
          <Stat color="border-primary text-primary" label="⏱" value={`${minutes}′`} />
        </div>
        {bestCombo >= 3 && <p className="text-sm text-muted">🔥 {bestCombo} {t.comboWord}</p>}
        {saved && (
          <p className="text-sm text-muted">
            🔥 <b className="text-fg">{saved.streak}</b> {t.streakDays} · ⚡ <b className="text-fg">{saved.totalXp}</b> XP
          </p>
        )}
        {saveError && (
          <div className="card border-bad/40 space-y-2">
            <p className="text-bad">{t.saveError}</p>
            <button className="btn" onClick={() => void save()}>{t.retry}</button>
          </div>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href={props.pathHref} className="btn">{t.toPath}</Link>
          <Link href={props.nextHref} className={`btn-primary ${saved ? "" : "pointer-events-none opacity-50"}`}>{props.nextLabel} →</Link>
        </div>
      </div>
    );
  }

  if (!card) return null;
  const progress = Math.round((100 * pos) / queue.length);
  const fbColor = feedback ? (feedback.ok ? "border-ok bg-ok/10" : "border-bad bg-bad/10") : "border-line bg-card";

  return (
    <div ref={topRef} className="mx-auto max-w-2xl pb-56">
      {/* верхняя полоса: выход, прогресс, серия */}
      <div className="sticky top-0 z-10 -mx-2 mb-4 flex items-center gap-3 bg-bg px-2 py-3">
        <button onClick={exit} className="text-2xl leading-none text-muted hover:text-fg" aria-label="×">×</button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-line">
          <div className="h-full rounded-full bg-ok transition-all duration-500" style={{ width: `${Math.max(3, progress)}%` }} />
        </div>
        {combo >= 2 && <span className="whitespace-nowrap text-sm font-bold text-warn">🔥 {combo}</span>}
      </div>

      <div className="mb-3 text-xs font-medium uppercase tracking-wide text-muted">{props.topicName} · {props.title}</div>

      <section key={`${pos}`} className="card animate-[fadein_.25s_ease-out] space-y-4 text-[1.05rem]">
        {card.kind === "text" && <Markdown text={card.md} answerLabel={t.answerReveal} />}

        {card.kind === "steps" && (
          <>
            <Markdown text={card.md} answerLabel={t.answerReveal} />
            {revealed === 0 && <p className="text-sm text-muted">{t.tryFirst}</p>}
            <ol className="space-y-3">
              {card.steps.slice(0, revealed).map((s, j) => (
                <li key={j} className="flex gap-3 animate-[fadein_.25s_ease-out]">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{j + 1}</span>
                  <div className="min-w-0 flex-1"><Markdown text={s} answerLabel={t.answerReveal} /></div>
                </li>
              ))}
            </ol>
          </>
        )}

        {card.kind === "quiz" && (
          <>
            <div className="font-semibold"><Markdown text={card.q} answerLabel={t.answerReveal} /></div>
            <div className="grid gap-2">
              {card.options.map((o, j) => {
                const picked = choice === j;
                const state = feedback
                  ? j === card.correct ? "border-ok bg-ok/10" : picked ? "border-bad bg-bad/10" : "border-line opacity-60"
                  : picked ? "border-primary bg-primary/10" : "border-line hover:bg-bg";
                return (
                  <button
                    key={j}
                    disabled={!!feedback}
                    onClick={() => setChoice(j)}
                    className={`flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left shadow-[0_3px_0_0_var(--line)] transition active:translate-y-0.5 active:shadow-none ${state}`}
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line text-xs font-bold text-muted">{LETTERS[j]}</span>
                    <span className="min-w-0 flex-1"><Markdown text={o} answerLabel={t.answerReveal} /></span>
                  </button>
                );
              })}
            </div>
          </>
        )}

        {card.kind === "input" && (
          <>
            <div className="font-semibold"><Markdown text={card.q} answerLabel={t.answerReveal} /></div>
            <input
              ref={inputRef}
              value={text}
              disabled={!!feedback}
              onChange={(e) => setText(e.target.value)}
              placeholder={t.answerPlaceholder}
              inputMode="text"
              autoComplete="off"
              className={`input text-lg ${feedback ? (feedback.ok ? "border-ok" : "border-bad") : ""}`}
            />
          </>
        )}
      </section>

      {/* нижняя панель: отзыв и главная кнопка */}
      <div className={`fixed inset-x-0 bottom-0 z-20 border-t-2 ${fbColor} transition-colors`}>
        <div className="mx-auto max-h-[55vh] max-w-2xl space-y-3 overflow-y-auto px-4 py-4">
          {feedback && card && (card.kind === "quiz" || card.kind === "input") && (
            <div className="space-y-1">
              <p className={`text-lg font-bold ${feedback.ok ? "text-ok" : "text-bad"}`}>{feedback.ok ? "✓" : "✗"} {feedback.title}</p>
              {!feedback.ok && card.kind === "input" && (
                <p className="text-sm"><b>{t.rightAnswer}</b> <Inline text={card.answers[0] ?? ""} /></p>
              )}
              {card.why && <div className="text-sm"><Markdown text={card.why} answerLabel={t.answerReveal} /></div>}
              {!feedback.ok && <p className="text-xs text-muted">↻ {t.repeatLater}</p>}
            </div>
          )}
          {main && (
            <button
              onClick={main.run}
              disabled={main.disabled}
              className={`w-full rounded-2xl px-4 py-3.5 text-base font-bold uppercase tracking-wide text-white shadow-[0_4px_0_0_rgba(0,0,0,0.25)] transition active:translate-y-1 active:shadow-none disabled:bg-line disabled:text-muted disabled:shadow-none ${feedback && !feedback.ok ? "bg-bad" : feedback ? "bg-ok" : "bg-primary"}`}
            >
              {main.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function Stat({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div className={`rounded-2xl border-2 ${color} px-2 py-3`}>
      <div className="text-xs font-bold uppercase">{label}</div>
      <div className="text-2xl font-extrabold">{value}</div>
    </div>
  );
}

function Inline({ text }: { text: string }) {
  return <span className="inline-block align-middle [&_p]:inline"><Markdown text={text} /></span>;
}
