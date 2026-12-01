import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { getT, nm, type Lang } from "@/lib/i18n";
import { studentSubjects } from "@/lib/student";
import { NO_THEORY_SUBJECTS, readCourse, theoryLangs } from "@/lib/theory";
import { isUnlocked, topicProgress } from "@/lib/theoryProgress";
import { Markdown } from "@/components/Markdown";

// Смещения узлов пути влево-вправо (змейка, как в Duolingo)
const ZIGZAG = [0, 44, 66, 44, 0, -44, -66, -44];

/**
 * Теория по теме: путь из уроков (по умолчанию) или весь конспект одной страницей (?view=read).
 * ?lang=tg|ru — язык текста (по умолчанию язык интерфейса).
 */
export default async function TheoryTopic({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ lang?: string; view?: string }> }) {
  const u = await requireStudent();
  if (!u.student.clusterId) redirect("/onboarding");
  if (!u.student.paidAt) redirect("/pay");
  const { code } = await params;
  const q = await searchParams;
  const { lang, t } = await getT();

  const subjects = await studentSubjects(u.student);
  const subject = subjects.find((s) => s.topics.some((x) => x.code === code));
  if (!subject || NO_THEORY_SUBJECTS.has(subject.id)) notFound();
  const ready = subject.topics.filter((x) => x.code === code || theoryLangs(subject.id, x.code).length > 0);
  const idx = ready.findIndex((x) => x.code === code);
  const topic = ready[idx];
  const prev = ready[idx - 1];
  const next = ready[idx + 1];

  const want: Lang = q.lang === "ru" || q.lang === "tg" ? q.lang : lang;
  const doc = readCourse(subject.id, code, want);
  if (!doc) notFound();
  const langs = theoryLangs(subject.id, code);
  const read = q.view === "read";
  const lq = doc.lang !== lang ? `?lang=${doc.lang}` : "";
  const progress = (await topicProgress(u.id, [code])).get(code);
  const lessons = doc.course.lessons;
  const total = lessons.length;
  const doneCount = lessons.filter((_, i) => progress?.done.has(i + 1)).length;
  const current = lessons.findIndex((_, i) => !progress?.done.has(i + 1)) + 1; // 0 — все уроки пройдены
  const finalOpen = isUnlocked(progress, 0, total);

  const viewHref = (v: "path" | "read") => {
    const p = new URLSearchParams();
    if (q.lang) p.set("lang", q.lang);
    if (v === "read") p.set("view", "read");
    const s = p.toString();
    return `/theory/${code}${s ? `?${s}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <nav className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/theory" className="btn py-1.5">← {t.backToTheory}</Link>
        <div className="flex flex-wrap gap-2">
          <div className="flex overflow-hidden rounded-lg border border-line text-xs">
            <Link href={viewHref("path")} className={`px-3 py-1.5 ${!read ? "bg-primary text-white" : "bg-card"}`}>{t.pathView}</Link>
            <Link href={viewHref("read")} className={`px-3 py-1.5 ${read ? "bg-primary text-white" : "bg-card"}`}>{t.readAll}</Link>
          </div>
          {langs.length > 1 && (
            <div className="flex overflow-hidden rounded-lg border border-line text-xs">
              {langs.map((l) => (
                <Link key={l} href={`/theory/${code}?lang=${l}${read ? "&view=read" : ""}`} className={`px-3 py-1.5 ${doc.lang === l ? "bg-primary text-white" : "bg-card"}`}>
                  {l === "ru" ? "РУ" : "ТҶ"}
                </Link>
              ))}
            </div>
          )}
        </div>
      </nav>

      <header className="card space-y-3">
        <div className="text-sm text-muted">{nm(subject, lang)}</div>
        <h1 className="h1">{nm(topic, doc.lang)}</h1>
        {doc.lang !== want && <div className="badge border-warn/40 text-warn">{t.theoryLangNote}</div>}
        {!read && doc.course.intro && <Markdown text={doc.course.intro} answerLabel={t.answerReveal} />}
        {!read && total > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">{t.lessonsDone}: <b className="text-fg">{doneCount}/{total}</b></span>
              <span className="font-semibold text-warn">⚡ {progress?.xp ?? 0} XP</span>
            </div>
            <div className="h-3 overflow-hidden rounded-full bg-bg">
              <div className="h-full rounded-full bg-ok transition-all" style={{ width: `${(100 * doneCount) / total}%` }} />
            </div>
            {progress?.finalDone ? (
              <p className="font-semibold text-ok">{t.topicDone}</p>
            ) : (
              <Link href={`/theory/${code}/${current || "final"}${lq}`} className="btn-primary w-full sm:w-auto">
                {current ? `${doneCount ? t.continueTopic : t.startLesson}: ${t.lessonWord} ${current}` : `🏆 ${t.finalTest}`} →
              </Link>
            )}
          </div>
        )}
      </header>

      {read ? (
        <article className="card">
          <Markdown text={doc.text.replace(/^#\s+.*\n/, "")} answerLabel={t.answerReveal} />
        </article>
      ) : (
        <ol className="card flex flex-col items-center gap-7 py-8">
          {lessons.map((l, i) => {
            const n = i + 1;
            const done = !!progress?.done.has(n);
            const open = isUnlocked(progress, n, total);
            const isCurrent = n === current;
            const ring = done
              ? "bg-ok text-white border-ok shadow-[0_6px_0_0_rgba(20,100,55,0.9)]"
              : isCurrent
                ? "bg-primary text-white border-primary shadow-[0_6px_0_0_rgba(25,60,150,0.9)] animate-pulse"
                : open
                  ? "bg-card text-primary border-primary shadow-[0_6px_0_0_var(--line)]"
                  : "bg-bg text-muted border-line shadow-[0_6px_0_0_var(--line)]";
            const node = (
              <span className={`flex h-16 w-16 items-center justify-center rounded-full border-2 text-2xl font-bold transition active:translate-y-1 active:shadow-none ${ring}`}>
                {done ? (progress?.perfect.has(n) ? "★" : "✓") : open ? n : "🔒"}
              </span>
            );
            return (
              <li key={n} className="flex w-full max-w-xs flex-col items-center text-center" style={{ transform: `translateX(${ZIGZAG[i % ZIGZAG.length]}px)` }}>
                {isCurrent && <span className="mb-2 rounded-xl border border-primary bg-card px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary">{doneCount ? t.continueTopic : t.startLesson}</span>}
                {open ? <Link href={`/theory/${code}/${n}${lq}`} aria-label={`${t.lessonWord} ${n}`}>{node}</Link> : <span title={t.lockedHint}>{node}</span>}
                <span className="mt-2 text-xs text-muted">{t.lessonWord} {n}</span>
                <span className={`text-sm font-medium ${open ? "" : "text-muted"}`}>{l.title}</span>
              </li>
            );
          })}
          {total > 0 && (
            <li className="flex flex-col items-center text-center">
              {finalOpen ? (
                <Link href={`/theory/${code}/final${lq}`} className={`flex h-20 w-20 items-center justify-center rounded-full border-2 text-4xl transition active:translate-y-1 ${progress?.finalDone ? "border-warn bg-warn/15" : "border-warn bg-warn/10 animate-bounce"}`}>🏆</Link>
              ) : (
                <span title={t.lockedHint} className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-line bg-bg text-4xl grayscale">🏆</span>
              )}
              <span className="mt-2 text-sm font-semibold">{t.finalTest}</span>
              <span className="max-w-xs text-xs text-muted">{t.finalHint}</span>
            </li>
          )}
        </ol>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        {prev ? <Link href={`/theory/${prev.code}`} className="btn">← {nm(prev, lang)}</Link> : <span />}
        <Link href={`/practice/${subject.id}`} className="btn-primary">{t.goPractice} →</Link>
        {next ? <Link href={`/theory/${next.code}`} className="btn">{nm(next, lang)} →</Link> : <span />}
      </div>
    </div>
  );
}
