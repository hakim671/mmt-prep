import "server-only";
import { db } from "./db";

// Прогресс по теории считается из журнала TheoryLog (см. prisma/schema.prisma).

export type TopicProgress = {
  done: Set<number>;     // пройденные уроки (1..n)
  perfect: Set<number>;  // пройденные хотя бы раз без ошибок
  finalDone: boolean;    // итоговое испытание пройдено
  xp: number;            // сумма лучших результатов по урокам темы
};

const empty = (): TopicProgress => ({ done: new Set(), perfect: new Set(), finalDone: false, xp: 0 });

export async function topicProgress(userId: string, codes?: string[]): Promise<Map<string, TopicProgress>> {
  const logs = await db.theoryLog.findMany({
    where: { userId, ...(codes ? { topicCode: { in: codes } } : {}) },
    select: { topicCode: true, lesson: true, xp: true, mistakes: true },
  });
  const best = new Map<string, number>();
  const out = new Map<string, TopicProgress>();
  for (const l of logs) {
    const p = out.get(l.topicCode) ?? empty();
    out.set(l.topicCode, p);
    if (l.lesson === 0) p.finalDone = true;
    else p.done.add(l.lesson);
    if (l.mistakes === 0 && l.lesson > 0) p.perfect.add(l.lesson);
    const k = `${l.topicCode}#${l.lesson}`;
    best.set(k, Math.max(best.get(k) ?? 0, l.xp));
  }
  for (const [k, xp] of best) out.get(k.split("#")[0])!.xp += xp;
  return out;
}

/** День по времени Душанбе (UTC+5) — серия не должна обрываться в полночь по UTC. */
const dayKey = (d: Date) => new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 10);

/** Общая статистика ученика: XP (лучшее за каждый урок), уроки, серия дней подряд с теорией. */
export async function theoryStats(userId: string) {
  const progress = await topicProgress(userId);
  let xp = 0, lessons = 0;
  for (const p of progress.values()) { xp += p.xp; lessons += p.done.size; }

  const recent = await db.theoryLog.findMany({
    where: { userId, createdAt: { gte: new Date(Date.now() - 400 * 86400_000) } },
    select: { createdAt: true },
    orderBy: { createdAt: "desc" },
  });
  const days = new Set(recent.map((r) => dayKey(r.createdAt)));
  let streak = 0;
  const cur = new Date();
  // Серия не обрывается, пока сегодняшний день не закончился: считаем от сегодня или от вчера
  if (!days.has(dayKey(cur))) cur.setTime(cur.getTime() - 86400_000);
  while (days.has(dayKey(cur))) { streak++; cur.setTime(cur.getTime() - 86400_000); }
  return { xp, lessons, streak, today: days.has(dayKey(new Date())) };
}

/** Урок n открыт, если пройден предыдущий; итоговое испытание (0) — когда пройдены все уроки. */
export function isUnlocked(p: TopicProgress | undefined, lesson: number, total: number) {
  if (lesson === 0) return !!p && Array.from({ length: total }, (_, i) => i + 1).every((n) => p.done.has(n));
  return lesson === 1 || !!p?.done.has(lesson - 1) || !!p?.done.has(lesson);
}
