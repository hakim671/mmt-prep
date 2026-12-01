import "server-only";
import { db } from "./db";
import { FULL_EXAM } from "./constants";
import { loadStates } from "./engine";
import { studentSubjects } from "./student";

/** Максимумы баллов субтестов А1..А4 (сумма 500). Зависят от специальности (п. 202 Порядка ЦВЭ). */
export type Layout = [number, number, number, number];
export const layoutOf = (s: { a1: number; a2: number; a3: number; a4: number }): Layout => [s.a1, s.a2, s.a3, s.a4];

/** «Фирӯз Раҳимов» → «Фирӯз Р.» — в таблице лидеров не показываем полные фамилии. */
export function shortName(name: string) {
  const [first, second] = name.trim().split(/\s+/);
  return second ? `${first} ${second[0]}.` : first || "—";
}

/** Самая частая раскладка максимумов среди специальностей кластера — используется, пока ученик не выбрал специальность. */
export async function defaultLayout(clusterId: number): Promise<Layout> {
  const rows = await db.specialty.groupBy({ by: ["a1", "a2", "a3", "a4"], where: { clusterId }, _count: { _all: true } });
  rows.sort((a, b) => b._count._all - a._count._all);
  if (rows.length) return layoutOf(rows[0]);
  // Перечень специальностей не загружен (npm run db:seed) — делим 500 поровну, только чтобы не упасть
  const q = FULL_EXAM.maxScore / 4;
  return [q, q, q, q];
}

/** Раскладка ученика: по целевой специальности, иначе самая частая в кластере. */
export async function studentLayout(profile: { clusterId: number | null; targetSpecialtyId: string | null }) {
  const spec = profile.targetSpecialtyId ? await db.specialty.findUnique({ where: { id: profile.targetSpecialtyId } }) : null;
  if (spec && spec.clusterId === profile.clusterId) return { layout: layoutOf(spec), specialty: spec };
  return { layout: await defaultLayout(profile.clusterId ?? 0), specialty: null };
}

/** Балл ММТ (0..500): доля по каждому субтесту × его максимум. fractions: subjectId → 0..1, order: subjectId → 1..4. */
export function scoreWithLayout(fractions: Map<string, number>, order: Map<string, number>, layout: Layout) {
  let sum = 0;
  for (const [sid, f] of fractions) sum += f * (layout[(order.get(sid) ?? 1) - 1] ?? 0);
  return sum;
}

/**
 * Рейтинг кластера по полному пробному ММТ.
 * У каждого ученика берётся последний результат за FULL_EXAM.rankDays дней (балл из 500 по его специальности).
 * Место = 1 + число учеников с бо́льшим баллом (одинаковый балл — одинаковое место).
 */
export async function clusterRanking(clusterId: number) {
  const since = new Date(Date.now() - FULL_EXAM.rankDays * 86_400_000);
  const exams = await db.exam.findMany({
    where: {
      kind: "FULL", finishedAt: { gte: since }, score: { not: null },
      user: { role: "STUDENT", student: { clusterId } },
    },
    orderBy: { finishedAt: "desc" },
    select: { userId: true, score: true, finishedAt: true, user: { select: { name: true } } },
  });
  const latest = new Map<string, (typeof exams)[number]>();
  for (const e of exams) if (!latest.has(e.userId)) latest.set(e.userId, e);

  const rows = [...latest.values()]
    .map((e) => ({ userId: e.userId, name: shortName(e.user.name), score: e.score ?? 0, at: e.finishedAt! }))
    .sort((a, b) => b.score - a.score || a.at.getTime() - b.at.getTime());

  let place = 0;
  return rows.map((r, i) => {
    if (i === 0 || r.score < rows[i - 1].score) place = i + 1;
    return { ...r, place };
  });
}

export type RankRow = Awaited<ReturnType<typeof clusterRanking>>[number];

/**
 * Прогноз: ожидаемая доля 0..1 по каждому субтесту.
 * Уровень знаний субтеста — средний уровень тем, взвешенный по числу заданий (освоенная тема = 1).
 * Если есть полные пробные ММТ — 60% среднее двух последних по этому субтесту + 40% уровень знаний.
 * Балл из 500 получается через scoreWithLayout для нужной специальности.
 */
export async function predictFractions(userId: string) {
  const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId } });
  if (!profile.diagnosticDoneAt) return null;
  const subjects = await studentSubjects(profile);
  const states = await loadStates(userId, subjects.flatMap((s) => s.topics.map((t) => t.id)));
  const full = await db.exam.findMany({
    where: { userId, kind: "FULL", finishedAt: { not: null }, report: { not: null } },
    orderBy: { finishedAt: "desc" },
    take: 2,
    select: { report: true },
  });
  const examFrac = new Map<string, number[]>();
  for (const e of full) {
    const r = JSON.parse(e.report!) as { subjects: { id: string; points?: number; max?: number }[] };
    for (const s of r.subjects) if (s.max) examFrac.set(s.id, [...(examFrac.get(s.id) ?? []), (s.points ?? 0) / s.max]);
  }

  const fractions = new Map<string, number>();
  const order = new Map<string, number>();
  for (const s of subjects) {
    let num = 0, den = 0;
    for (const t of s.topics) {
      const st = states.get(t.id);
      num += t.blueprint * (st?.status === "MASTERED" ? 1 : (st?.estimate ?? 0));
      den += t.blueprint;
    }
    const knowledge = den ? num / den : 0;
    const ex = examFrac.get(s.id);
    fractions.set(s.id, ex?.length ? 0.6 * (ex.reduce((a, b) => a + b, 0) / ex.length) + 0.4 * knowledge : knowledge);
    order.set(s.id, s.order);
  }
  return { fractions, order, examsUsed: full.length };
}
