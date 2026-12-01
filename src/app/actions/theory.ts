"use server";

import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { studentSubjects } from "@/lib/student";
import { NO_THEORY_SUBJECTS, readCourse } from "@/lib/theory";
import { isUnlocked, theoryStats, topicProgress } from "@/lib/theoryProgress";
import { xpFor } from "@/lib/lessons";

/** Урок теории пройден (lesson 0 — итоговое испытание). Возвращает заработанный XP и общую статистику. */
export async function completeLessonAction(code: string, lesson: number, mistakes: number, lang: string) {
  const u = await requireStudent();
  const subject = (await studentSubjects(u.student)).find((s) => s.topics.some((t) => t.code === code));
  if (!subject || NO_THEORY_SUBJECTS.has(subject.id)) throw new Error("topic");
  const doc = readCourse(subject.id, code, lang === "ru" ? "ru" : "tg");
  const total = doc?.course.lessons.length ?? 0;
  if (!Number.isInteger(lesson) || lesson < 0 || lesson > total) throw new Error("lesson");
  const progress = (await topicProgress(u.id, [code])).get(code);
  if (!isUnlocked(progress, lesson, total)) throw new Error("locked");

  const m = Math.max(0, Math.min(999, Math.floor(Number(mistakes) || 0)));
  const xp = xpFor(lesson === 0, m);
  const firstTime = lesson === 0 ? !progress?.finalDone : !progress?.done.has(lesson);
  await db.theoryLog.create({ data: { userId: u.id, topicCode: code, lesson, xp, mistakes: m } });
  const stats = await theoryStats(u.id);
  return { earned: xp, firstTime, totalXp: stats.xp, lessons: stats.lessons, streak: stats.streak };
}
