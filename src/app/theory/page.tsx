import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { getT, nm } from "@/lib/i18n";
import { studentSubjects } from "@/lib/student";
import { NO_THEORY_SUBJECTS, readCourse } from "@/lib/theory";
import { theoryStats, topicProgress } from "@/lib/theoryProgress";

/** Теория: статистика ученика (XP, серия дней) и по каждому предмету — темы с прогрессом уроков. */
export default async function TheoryPage() {
  const u = await requireStudent();
  if (!u.student.clusterId) redirect("/onboarding");
  if (!u.student.paidAt) redirect("/pay");
  const { lang, t } = await getT();
  const subjects = (await studentSubjects(u.student)).filter((s) => !NO_THEORY_SUBJECTS.has(s.id));
  const [progress, stats] = await Promise.all([topicProgress(u.id), theoryStats(u.id)]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="h1">{t.theoryTitle}</h1>
        <p className="mt-1 text-muted">{t.theoryHint}</p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div className="card flex flex-col items-center gap-0.5 px-2 py-3 text-center">
          <span className={`text-2xl ${stats.today ? "" : "grayscale"}`}>🔥</span>
          <b className="text-xl">{stats.streak}</b>
          <span className="text-xs text-muted">{t.streakDays}</span>
        </div>
        <div className="card flex flex-col items-center gap-0.5 px-2 py-3 text-center">
          <span className="text-2xl">⚡</span>
          <b className="text-xl">{stats.xp}</b>
          <span className="text-xs text-muted">{t.xpTotal} (XP)</span>
        </div>
        <div className="card flex flex-col items-center gap-0.5 px-2 py-3 text-center">
          <span className="text-2xl">📚</span>
          <b className="text-xl">{stats.lessons}</b>
          <span className="text-xs text-muted">{t.lessonsDone}</span>
        </div>
      </div>

      {subjects.map((s) => (
        <section key={s.id} className="card">
          <h2 className="h2 mb-3">{nm(s, lang)}</h2>
          <ul className="divide-y divide-line">
            {s.topics.map((x) => {
              const doc = readCourse(s.id, x.code, lang);
              const total = doc?.course.lessons.length ?? 0;
              const p = progress.get(x.code);
              const done = p ? Math.min(total, p.done.size) : 0;
              return (
                <li key={x.id} className="flex items-center gap-3 py-2.5">
                  <span className="text-xl">{p?.finalDone ? "🏆" : done ? "📘" : doc ? "📗" : "⏳"}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium">{nm(x, lang)}</div>
                    {total > 0 && (
                      <div className="mt-1 flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-bg">
                          <div className="h-full rounded-full bg-ok" style={{ width: `${(100 * done) / total}%` }} />
                        </div>
                        <span className="w-10 text-right text-xs text-muted">{done}/{total}</span>
                      </div>
                    )}
                  </div>
                  {doc ? (
                    <Link href={`/theory/${x.code}`} className={`${done && !p?.finalDone ? "btn-primary" : "btn"} py-1.5`}>
                      {p?.finalDone ? t.repeatLesson : done ? t.continueTopic : t.study}
                    </Link>
                  ) : (
                    <span className="badge text-muted">{t.theorySoon}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
