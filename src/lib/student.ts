import "server-only";
import { db } from "./db";

/** Предметы кластера ученика с учётом языка (кластер 3: адабиёти тоҷик или рус). */
export async function studentSubjects(profile: { clusterId: number | null; examLang: string }) {
  if (!profile.clusterId) return [];
  const rows = await db.clusterSubject.findMany({
    where: { clusterId: profile.clusterId, OR: [{ onlyLang: null }, { onlyLang: profile.examLang }] },
    include: { subject: { include: { topics: { include: { prereqs: true }, orderBy: { order: "asc" } } } } },
    orderBy: { order: "asc" },
  });
  return rows.map((r) => ({ ...r.subject, weight: r.weight, order: r.order })); // order: 1..4 = субтест А1..А4
}
export type StudentSubject = Awaited<ReturnType<typeof studentSubjects>>[number];

/**
 * На каких языках давать вопросы по предмету: сначала язык ученика, затем запасной
 * (если задач на языке ученика по теме нет — например, физика на русском, — даём таджикские).
 */
export function contentLangs(subject: { langMode: string }, examLang: string): string[] {
  if (subject.langMode === "tg") return ["tg"];
  if (subject.langMode === "ru") return ["ru"];
  if (subject.langMode === "foreign") return ["en"];
  return examLang === "ru" ? ["ru", "tg"] : ["tg", "ru"];
}

/** Куда отправить ученика (онбординг → оплата → первый пробный тест → пробный тест раз в 2 недели), либо null если можно практиковаться. */
export function nextStep(p: {
  clusterId: number | null; paidAt: Date | null; diagnosticDoneAt: Date | null; nextCheckinDue: Date | null;
}): string | null {
  if (!p.clusterId) return "/onboarding";
  if (!p.paidAt) return "/pay";
  if (!p.diagnosticDoneAt) return "/exam?kind=DIAGNOSTIC";
  if (p.nextCheckinDue && p.nextCheckinDue.getTime() <= Date.now()) return "/exam?kind=CHECKIN";
  return null;
}
