import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { FULL_EXAM } from "@/lib/constants";
import { db } from "@/lib/db";
import { getT, nm } from "@/lib/i18n";
import { clusterRanking, defaultLayout, layoutOf, predictFractions, scoreWithLayout, studentLayout } from "@/lib/mmt";
import { studentSubjects } from "@/lib/student";
import { setTargetSpecialtyAction, startFullExamAction } from "../actions/mmt";
import { SpecialtyPicker } from "./SpecialtyPicker";

const MAX = FULL_EXAM.maxScore;
const ball = (share: number) => Math.round(share * MAX); // доля 0..1 → баллы ММТ из 500

/** Раздел «Экзамен»: полный пробный ММТ, место в кластере, таблица лидеров и прогноз поступления. */
export default async function MmtPage() {
  const u = await requireStudent();
  const p = u.student;
  if (!p.clusterId) redirect("/onboarding");
  if (!p.paidAt) redirect("/pay");
  const { lang, t } = await getT();

  const [cluster, subjects, ranking, prediction, open, history, mine, specs, clusterLayout] = await Promise.all([
    db.cluster.findUniqueOrThrow({ where: { id: p.clusterId } }),
    studentSubjects(p),
    clusterRanking(p.clusterId),
    predictFractions(u.id),
    db.exam.findFirst({ where: { userId: u.id, kind: "FULL", finishedAt: null, deadlineAt: { gt: new Date() } } }),
    db.exam.findMany({ where: { userId: u.id, kind: "FULL", finishedAt: { not: null } }, orderBy: { startedAt: "desc" }, take: 10 }),
    studentLayout(p),
    db.specialty.findMany({ where: { clusterId: p.clusterId }, orderBy: lang === "ru" ? { nameRu: "asc" } : { nameTg: "asc" }, select: { id: true, nameTg: true, nameRu: true, a1: true, a2: true, a3: true, a4: true } }),
    defaultLayout(p.clusterId),
  ]);
  const forecast = prediction ? scoreWithLayout(prediction.fractions, prediction.order, mine.layout) : null;
  // Название субтеста А1..А4 у этого ученика (в кластере 3 — его вариант литературы)
  const slotName = (i: number) => { const s = subjects.find((x) => x.order === i + 1); return s ? nm(s, lang) : `А${i + 1}`; };
  const totalQuestions = subjects.reduce((a, s) => a + Math.round(s.topics.reduce((x, tp) => x + tp.blueprint, 0)), 0);
  const me = ranking.find((r) => r.userId === u.id);
  const top = ranking.slice(0, FULL_EXAM.leaderboard);
  const meOutside = me && !top.some((r) => r.userId === u.id);
  const fmt = (d: Date) => d.toLocaleDateString(lang === "ru" ? "ru-RU" : "tg-TJ");

  return (
    <div className="space-y-5">
      <h1 className="h1">{t.mmtTitle}</h1>

      <section className="card space-y-3">
        <p>{t.mmtIntro}</p>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="badge">{t.cluster} {cluster.id}. {nm(cluster, lang)}</span>
          <span className="badge">~{totalQuestions} {t.questionsCount}</span>
          <span className="badge">{cluster.minutes} {t.minutesShort}</span>
        </div>
        <p className="text-sm text-muted">{t.mmtNote}</p>
        {p.diagnosticDoneAt ? (
          <form action={startFullExamAction}>
            <button className="btn-primary w-full text-base sm:w-auto">{open ? t.continue : t.mmtStart}</button>
          </form>
        ) : (
          <Link href="/exam?kind=DIAGNOSTIC" className="btn-primary">{t.mmtNeedDiag} →</Link>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card">
          <div className="text-sm text-muted">{t.yourPlace}</div>
          {me ? (
            <>
              <div className="text-5xl font-bold text-primary">{me.place}</div>
            </>
          ) : (
            <div className="mt-2 text-lg">{t.noPlace}</div>
          )}
        </section>
        <section className="card">
          <div className="text-sm text-muted">{t.forecast}</div>
          {prediction ? (
            <>
              <div className="text-5xl font-bold">{Math.round(forecast ?? 0)} <span className="text-xl font-normal text-muted">/ {MAX}</span></div>
              {prediction.examsUsed === 0 && <div className="mt-1 text-sm text-muted">{t.forecastNoExam}</div>}
            </>
          ) : (
            <div className="mt-2 text-lg">{t.mmtNeedDiag}</div>
          )}
        </section>
      </div>

      <section className="card space-y-2">
        <h2 className="h2">{t.targetSpecialty}</h2>
        <p className="text-sm text-muted">{t.targetSpecialtyHint}</p>
        {/* key: после сохранения пересоздаём выбор с новой сохранённой специальностью (прогноз и шансы пересчитываются на сервере) */}
        <SpecialtyPicker
          key={mine.specialty?.id ?? "none"}
          options={specs.map((s) => ({ id: s.id, name: lang === "ru" ? s.nameRu : s.nameTg, layout: layoutOf(s) }))}
          savedId={mine.specialty?.id ?? ""}
          defaultLayout={clusterLayout}
          slotNames={[0, 1, 2, 3].map(slotName)}
          action={setTargetSpecialtyAction}
          labels={{ none: t.specialtyDefault, maxBySubtest: t.maxBySubtest }}
        />
      </section>

      <section className="card">
        <h2 className="h2 mb-3">{t.leaderboard}</h2>
        {top.length === 0 ? (
          <p className="text-sm text-muted">{t.leaderboardEmpty}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th className="w-16">{t.place}</th><th>{t.student}</th><th className="w-28 text-right">{t.points}</th></tr></thead>
              <tbody>
                {top.map((r) => <Row key={r.userId} r={r} mine={r.userId === u.id} you={t.you} />)}
                {meOutside && me && (
                  <>
                    <tr><td colSpan={3} className="text-center text-muted">…</td></tr>
                    <Row r={me} mine you={t.you} />
                  </>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {history.length > 0 && (
        <section className="card">
          <h2 className="h2 mb-2">{t.fullHistory}</h2>
          <ul className="space-y-1 text-sm">
            {history.map((e) => (
              <li key={e.id} className="flex justify-between gap-2">
                <Link href={`/exam/${e.id}/result`} className="text-primary">{fmt(e.startedAt)}</Link>
                <span>{ball(e.score ?? 0)} / {MAX}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Row({ r, mine, you }: { r: { place: number; name: string; score: number }; mine: boolean; you: string }) {
  return (
    <tr className={mine ? "bg-primary/5 font-semibold" : ""}>
      <td>{r.place}</td>
      <td>{r.name}{mine ? ` (${you})` : ""}</td>
      <td className="text-right">{ball(r.score)}</td>
    </tr>
  );
}
