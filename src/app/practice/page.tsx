import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { subjectOverview } from "@/lib/engine";
import { getT, nm } from "@/lib/i18n";
import { nextStep } from "@/lib/student";

/** Выбор предмета для тренировки. */
export default async function PracticeHome() {
  const u = await requireStudent();
  const step = nextStep(u.student);
  if (step) redirect(step);
  const { lang, t } = await getT();
  const subjects = await subjectOverview(u.id);
  const pct = (x: number) => Math.round(x * 100);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="h1">{t.chooseSubject}</h1>
        <p className="mt-1 text-muted">{t.chooseSubjectHint}</p>
      </div>
      {u.student.completedAt && <div className="card border-ok/40 bg-ok/5"><b>{t.completedTitle}</b> {t.completedText}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        {subjects.map((s) => (
          <Link key={s.id} href={`/practice/${s.id}`} className="card group flex flex-col gap-3 transition hover:border-primary">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-lg font-semibold">{nm(s, lang)}</h2>
              <span className="badge">{s.mastered}/{s.total} {t.topicsDone}</span>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted">
                <span>{t.estimate}</span>
                <span>{pct(s.level)}%</span>
              </div>
              <div className="h-2 rounded-full bg-bg">
                <div className={`h-2 rounded-full ${s.level >= 0.8 ? "bg-ok" : s.level >= 0.5 ? "bg-warn" : "bg-bad"}`} style={{ width: `${pct(s.level)}%` }} />
              </div>
            </div>
            {s.current && <div className="text-sm"><span className="text-muted">{t.nowLearning}:</span> {nm(s.current, lang)}</div>}
            {!s.current && s.weak.length > 0 && (
              <div className="text-sm">
                <span className="text-muted">{t.weakest}:</span> {s.weak.map((w) => nm(w, lang)).join(", ")}
              </div>
            )}
            {s.recentAccuracy !== null && (
              <div className="text-xs text-muted">{t.recentAcc}: {pct(s.recentAccuracy)}%</div>
            )}
            <span className="btn-primary mt-auto self-start group-hover:bg-primary/90">{t.train} →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
