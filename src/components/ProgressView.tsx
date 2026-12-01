import Link from "next/link";
import { db } from "@/lib/db";
import type { Dict, Lang } from "@/lib/i18n";
import { nm } from "@/lib/i18n";
import { studentSubjects } from "@/lib/student";

/** Прогресс ученика (страница «Прогресс»). */
export async function ProgressView({ userId, t, lang }: { userId: string; t: Dict; lang: Lang }) {
  const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId }, include: { cluster: true } });
  const subjects = await studentSubjects(profile);
  const ids = subjects.flatMap((s) => s.topics.map((x) => x.id));
  const states = new Map((await db.topicState.findMany({ where: { userId, topicId: { in: ids } } })).map((s) => [s.topicId, s]));
  const [solved, correct, exams, last] = await Promise.all([
    db.attempt.count({ where: { userId } }),
    db.attempt.count({ where: { userId, correct: true } }),
    db.exam.findMany({ where: { userId, finishedAt: { not: null } }, orderBy: { startedAt: "desc" }, take: 20 }),
    db.attempt.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, select: { createdAt: true } }),
  ]);
  const masteredCount = ids.filter((id) => states.get(id)?.status === "MASTERED").length;
  const fmt = (d: Date) => d.toLocaleDateString(lang === "ru" ? "ru-RU" : "tg-TJ");

  const statusLabel = (s?: string) => (s === "MASTERED" ? t.statusMASTERED : s === "ACTIVE" ? t.statusACTIVE : t.statusNEW);
  const statusCls = (s?: string) => (s === "MASTERED" ? "border-ok/40 text-ok" : s === "ACTIVE" ? "border-primary/40 text-primary" : "");

  return (
    <div className="space-y-5">
      {profile.cluster && <div className="text-muted">{t.cluster} {profile.cluster.id}. {nm(profile.cluster, lang)}</div>}
      <div className="grid gap-3 sm:grid-cols-4">
        <Stat label={t.topicsMastered} value={`${masteredCount}/${ids.length}`} />
        <Stat label={t.solved} value={String(solved)} />
        <Stat label={t.accuracy} value={solved ? `${Math.round((correct / solved) * 100)}%` : "—"} />
        <Stat label={t.nextCheckin} value={profile.nextCheckinDue ? fmt(profile.nextCheckinDue) : "—"} />
      </div>
      {last && <div className="text-sm text-muted">{t.lastActive}: {fmt(last.createdAt)}</div>}

      {subjects.map((s) => (
        <section key={s.id} className="card">
          <h2 className="h2 mb-3">{nm(s, lang)}</h2>
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>{t.topic}</th><th className="w-40">{t.estimate}</th><th className="w-28">{t.status}</th></tr></thead>
              <tbody>
                {s.topics.map((x) => {
                  const st = states.get(x.id);
                  const est = Math.round((st?.status === "MASTERED" ? 1 : (st?.estimate ?? 0)) * 100);
                  return (
                    <tr key={x.id}>
                      <td>{nm(x, lang)}</td>
                      <td>
                        <div className="h-2 rounded-full bg-bg">
                          <div className={`h-2 rounded-full ${est >= 80 ? "bg-ok" : est >= 50 ? "bg-warn" : "bg-bad"}`} style={{ width: `${est}%` }} />
                        </div>
                      </td>
                      <td><span className={`badge ${statusCls(st?.status)}`}>{statusLabel(st?.status)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      {exams.length > 0 && (
        <section className="card">
          <h2 className="h2 mb-2">{t.history}</h2>
          <ul className="space-y-1 text-sm">
            {exams.map((e) => (
              <li key={e.id} className="flex justify-between gap-2">
                <Link href={`/exam/${e.id}/result`} className="text-primary">
                  {e.kind === "DIAGNOSTIC" ? t.diagTitle : e.kind === "FULL" ? t.mmtTitle : t.checkinTitle} · {fmt(e.startedAt)}
                </Link>
                <span>{Math.round((e.score ?? 0) * 100)}%</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card">
      <div className="text-xs text-muted">{label}</div>
      <div className="text-2xl font-bold">{value}</div>
    </div>
  );
}
