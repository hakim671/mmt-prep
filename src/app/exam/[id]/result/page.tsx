import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { ExamReport } from "@/lib/exams";
import { getT, nm } from "@/lib/i18n";
import { parseJSON } from "@/lib/grading";
import { clusterRanking } from "@/lib/mmt";

const pct = (s: number, n: number) => (n ? Math.round((s / n) * 100) : 0);

export default async function ExamResult({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser(["STUDENT", "ADMIN"]);
  const { id } = await params;
  const exam = await db.exam.findUnique({ where: { id } });
  if (!exam) notFound();
  if (u.role === "STUDENT" && exam.userId !== u.id) notFound();
  if (!exam.finishedAt) redirect(`/exam/${id}`);
  const { lang, t } = await getT();
  const r = parseJSON<ExamReport | null>(exam.report, null);
  if (!r) return <p className="card">…</p>;
  const topics = [...r.topics].sort((a, b) => a.score / a.n - b.score / b.n);
  const weak = topics.filter((x) => x.score / x.n < 0.6);
  const strong = topics.filter((x) => x.score / x.n >= 0.6).reverse();
  const full = exam.kind === "FULL";
  const pts = (x?: number) => (x === undefined ? "—" : String(Math.round(x)));
  // Место в кластере (по последнему полному экзамену ученика за 30 дней)
  let place: number | null = null;
  if (full) {
    const profile = await db.studentProfile.findUnique({ where: { userId: exam.userId } });
    if (profile?.clusterId) place = (await clusterRanking(profile.clusterId)).find((x) => x.userId === exam.userId)?.place ?? null;
  }

  return (
    <div className="space-y-5">
      <h1 className="h1">{full ? t.mmtTitle : t.examResult}</h1>
      <div className="card flex flex-wrap items-end gap-6">
        <div>
          <div className="text-sm text-muted">{t.overall}</div>
          {full ? (
            <>
              <div className="text-4xl font-bold">{pts(r.total.mmt)} <span className="text-xl font-normal text-muted">/ {pts(r.total.mmtMax)}</span></div>
              <div className="text-xs text-muted">{r.specialty ? nm(r.specialty, lang) : t.specialtyDefault}</div>
            </>
          ) : (
            <div className="text-4xl font-bold">{pct(r.total.score, r.total.n)}%</div>
          )}
        </div>
        {place !== null && (
          <div>
            <div className="text-sm text-muted">{t.yourPlace}</div>
            <div className="text-4xl font-bold text-primary">{place}</div>
          </div>
        )}
        {r.subjects.map((s) => (
          <div key={s.id} className="min-w-32 flex-1">
            <div className="text-sm text-muted">{nm(s, lang)}</div>
            <div className="text-xl font-semibold">{full ? `${pts(s.mmt)} / ${pts(s.mmtMax)}` : `${pct(s.score, s.n)}%`}</div>
            <div className="mt-1 h-2 rounded-full bg-bg"><div className="h-2 rounded-full bg-primary" style={{ width: `${full ? pct(s.points ?? 0, s.max ?? 0) : pct(s.score, s.n)}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="h2 mb-2 text-bad">{t.weakTopics}</h2>
          <ul className="space-y-1 text-sm">{weak.map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{nm(x, lang)}</span><span className="text-muted">{pct(x.score, x.n)}%</span></li>)}</ul>
        </section>
        <section className="card">
          <h2 className="h2 mb-2 text-ok">{t.strongTopics}</h2>
          <ul className="space-y-1 text-sm">{strong.map((x) => <li key={x.id} className="flex justify-between gap-2"><span>{nm(x, lang)}</span><span className="text-muted">{pct(x.score, x.n)}%</span></li>)}</ul>
        </section>
      </div>
      {u.role === "STUDENT" && (
        <div className="flex flex-wrap gap-2">
          <Link href="/practice" className="btn-primary">{t.goPractice} →</Link>
          {full && <Link href="/mmt" className="btn">{t.mmtBack}</Link>}
        </div>
      )}
    </div>
  );
}
