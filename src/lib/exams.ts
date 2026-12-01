import "server-only";
import { db } from "./db";
import { EXAM, FULL_EXAM } from "./constants";
import { grade, publicQuestion } from "./grading";
import { loadStates, pickQuestion, topicPriority } from "./engine";
import { contentLangs, studentSubjects, type StudentSubject } from "./student";
import { scoreWithLayout, studentLayout } from "./mmt";

export type ExamKind = "DIAGNOSTIC" | "CHECKIN" | "FULL";

const shuffle = <T,>(a: T[]) => {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

/**
 * Полный пробный ММТ: по каждому предмету столько заданий по теме, сколько их в реальном субтесте (blueprint),
 * распределение по методу наибольшего остатка. Внутри субтеста задания идут по типам: выбор → соответствие → краткий ответ.
 */
async function fullExamItems(userId: string, subjects: StudentSubject[], examLang: string) {
  const items: string[] = [];
  const used = new Set<string>();
  for (const s of subjects) {
    const langs = contentLangs(s, examLang);
    const sum = s.topics.reduce((a, t) => a + t.blueprint, 0);
    if (!sum) continue;
    const total = Math.round(sum);
    const quota = s.topics.map((t) => ({ t, n: Math.floor((t.blueprint * total) / sum), rest: ((t.blueprint * total) / sum) % 1 }));
    let left = total - quota.reduce((a, q) => a + q.n, 0);
    for (const q of [...quota].sort((a, b) => b.rest - a.rest)) { if (left <= 0) break; q.n++; left--; }

    // Состав типов заданий одинаков у всех учеников (иначе максимум баллов разный и рейтинг нечестный):
    // доли типов — как в банке задач предмета на языке ученика
    const bank = await db.question.groupBy({
      by: ["type"],
      where: { status: "APPROVED", lang: langs[0], topicId: { in: s.topics.map((t) => t.id) } },
      _count: { _all: true },
    });
    const bankTotal = bank.reduce((a, r) => a + r._count._all, 0);
    const need = new Map<string, number>();
    if (bankTotal) {
      const raw = bank.map((r) => ({ type: r.type, x: (r._count._all * total) / bankTotal }));
      raw.forEach((r) => need.set(r.type, Math.floor(r.x)));
      let rest = total - [...need.values()].reduce((a, b) => a + b, 0);
      for (const r of [...raw].sort((a, b) => (b.x % 1) - (a.x % 1))) { if (rest <= 0) break; need.set(r.type, need.get(r.type)! + 1); rest--; }
    }
    // Тип для очередного задания: случайно, пропорционально тому, сколько заданий этого типа ещё нужно
    const typesToTry = () => {
      const open = [...need.entries()].filter(([, n]) => n > 0);
      const out: string[] = [];
      while (open.length) {
        let r = Math.random() * open.reduce((a, [, n]) => a + n, 0);
        const i = open.findIndex(([, n]) => (r -= n) < 0);
        out.push(open.splice(i < 0 ? 0 : i, 1)[0][0]);
      }
      return out;
    };
    const pick = async (topicId: string) => {
      for (const type of typesToTry()) {
        const x = await pickQuestion({ userId, topicId, langs, difficulty: 2, exclude: used, onlyType: type });
        if (x) { need.set(type, need.get(type)! - 1); return x; }
      }
      return need.size ? null : pickQuestion({ userId, topicId, langs, difficulty: 2, exclude: used });
    };

    const picked: { id: string; type: string }[] = [];
    let deficit = 0;
    for (const q of quota) {
      for (let i = 0; i < q.n; i++) {
        const x = await pick(q.t.id);
        if (!x) { deficit++; continue; }
        used.add(x.id); picked.push({ id: x.id, type: x.type });
      }
    }
    // Если по какой-то теме не хватило задач нужного типа — добираем из самых весомых тем предмета
    const byWeight = [...s.topics].sort((a, b) => b.blueprint - a.blueprint);
    for (let i = 0; deficit > 0 && i < byWeight.length * 3; i++) {
      const x = await pick(byWeight[i % byWeight.length].id);
      if (!x) continue;
      used.add(x.id); picked.push({ id: x.id, type: x.type }); deficit--;
    }
    const order = (t: string) => { const i = FULL_EXAM.typeOrder.indexOf(t); return i < 0 ? 99 : i; };
    items.push(...picked.map((p) => ({ ...p, r: Math.random() })).sort((a, b) => order(a.type) - order(b.type) || a.r - b.r).map((p) => p.id));
  }
  return items;
}

/** Создаёт (или возвращает незавершённый) экзамен: 4 предмета × EXAM.perSubject заданий, EXAM.minutes минут. Полный ММТ — см. fullExamItems. */
export async function startExam(userId: string, kind: ExamKind) {
  const open = await db.exam.findFirst({ where: { userId, kind, finishedAt: null }, orderBy: { startedAt: "desc" } });
  if (open) {
    if (open.deadlineAt.getTime() > Date.now()) return open;
    await finishExam(open.id);
  }

  const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId }, include: { cluster: true } });
  const subjects = await studentSubjects(profile);

  if (kind === "FULL") {
    const full = await fullExamItems(userId, subjects, profile.examLang);
    const minutes = profile.cluster?.minutes ?? EXAM.minutes;
    return db.exam.create({
      data: {
        userId, kind,
        deadlineAt: new Date(Date.now() + minutes * 60_000),
        items: { create: full.map((questionId, order) => ({ questionId, order })) },
      },
    });
  }

  const states = await loadStates(userId, subjects.flatMap((s) => s.topics.map((t) => t.id)));

  const used = new Set<string>();
  const items: string[] = [];
  for (const s of subjects) {
    const langs = contentLangs(s, profile.examLang);
    let plan: string[];
    if (kind === "DIAGNOSTIC") {
      // Покрываем самые «весомые» темы предмета
      plan = [...s.topics].sort((a, b) => b.blueprint - a.blueprint).map((t) => t.id);
    } else {
      // Пробный тест (раз в 2 недели): половина — проверка удержания освоенных тем, половина — слабые темы
      const masteredT = shuffle(s.topics.filter((t) => states.get(t.id)?.status === "MASTERED")).map((t) => t.id);
      const weak = s.topics
        .filter((t) => states.get(t.id)?.status !== "MASTERED")
        .sort((a, b) => topicPriority(b.blueprint, s.weight, states.get(b.id)!) - topicPriority(a.blueprint, s.weight, states.get(a.id)!))
        .map((t) => t.id);
      const half = Math.floor(EXAM.perSubject / 2);
      const m = masteredT.slice(0, half);
      plan = [...m, ...weak, ...masteredT.slice(half)];
    }
    if (!plan.length) continue;
    let added = 0;
    for (let i = 0; added < EXAM.perSubject && i < plan.length * 4; i++) {
      const topicId = plan[i % plan.length];
      const q = await pickQuestion({ userId, topicId, langs, difficulty: 2, exclude: used });
      if (!q) continue;
      used.add(q.id);
      items.push(q.id);
      added++;
    }
  }

  return db.exam.create({
    data: {
      userId,
      kind,
      deadlineAt: new Date(Date.now() + EXAM.minutes * 60_000),
      items: { create: items.map((questionId, order) => ({ questionId, order })) },
    },
  });
}

export async function loadExamForUser(examId: string, userId: string) {
  let exam = await db.exam.findFirst({ where: { id: examId, userId } });
  if (!exam) return null;
  if (!exam.finishedAt && exam.deadlineAt.getTime() < Date.now()) {
    await finishExam(exam.id);
    exam = await db.exam.findUniqueOrThrow({ where: { id: examId } });
  }
  const items = await db.examItem.findMany({
    where: { examId },
    orderBy: { order: "asc" },
    include: { question: { include: { topic: { include: { subject: true } } } } },
  });
  return {
    exam,
    items: items.map((it) => ({
      order: it.order,
      answer: it.answer ? JSON.parse(it.answer) : null,
      subjectTg: it.question.topic.subject.nameTg,
      subjectRu: it.question.topic.subject.nameRu,
      question: publicQuestion(it.question),
    })),
  };
}

export async function saveExamAnswer(examId: string, userId: string, order: number, answer: unknown, timeMs: number) {
  const exam = await db.exam.findFirst({ where: { id: examId, userId } });
  if (!exam || exam.finishedAt) return false;
  if (exam.deadlineAt.getTime() + 30_000 < Date.now()) return false;
  await db.examItem.update({
    where: { examId_order: { examId, order } },
    data: { answer: JSON.stringify(answer ?? null), timeMs: Math.max(0, Math.round(timeMs || 0)) },
  });
  return true;
}

export type ExamReport = {
  // Только у полного экзамена FULL: points / max — сырые баллы за задания, mmt / mmtMax — балл ММТ (итог из 500)
  total: { n: number; score: number; points?: number; max?: number; mmt?: number; mmtMax?: number };
  // Специальность, по максимумам которой посчитан балл (null — самая частая раскладка кластера)
  specialty?: { nameTg: string; nameRu: string } | null;
  subjects: { id: string; nameTg: string; nameRu: string; n: number; score: number; points?: number; max?: number; mmt?: number; mmtMax?: number }[];
  topics: { id: string; nameTg: string; nameRu: string; subjectId: string; n: number; score: number }[];
};

export async function finishExam(examId: string) {
  const exam = await db.exam.findUniqueOrThrow({ where: { id: examId } });
  if (exam.finishedAt) return exam;
  // Защита от двойного завершения
  const claimed = await db.exam.updateMany({ where: { id: examId, finishedAt: null }, data: { finishedAt: new Date() } });
  if (claimed.count === 0) return db.exam.findUniqueOrThrow({ where: { id: examId } });

  const items = await db.examItem.findMany({
    where: { examId },
    include: { question: { include: { topic: { include: { subject: true } } } } },
  });

  const subj = new Map<string, ExamReport["subjects"][number]>();
  const top = new Map<string, ExamReport["topics"][number]>();
  const attempts = [];
  for (const it of items) {
    const q = it.question;
    const given = it.answer ? JSON.parse(it.answer) : null;
    const g = grade(q.type, q.answer, given);
    attempts.push({
      userId: exam.userId, questionId: q.id, topicId: q.topicId, mode: exam.kind, difficulty: q.difficulty,
      answer: it.answer ?? "null", correct: g.correct, score: g.score, timeMs: it.timeMs ?? 0,
    });
    const s = subj.get(q.topic.subjectId) ?? { id: q.topic.subjectId, nameTg: q.topic.subject.nameTg, nameRu: q.topic.subject.nameRu, n: 0, score: 0, points: 0, max: 0 };
    const pts = FULL_EXAM.points[q.type] ?? 1;
    s.n++; s.score += g.score; s.points! += g.score * pts; s.max! += pts; subj.set(s.id, s);
    const t = top.get(q.topicId) ?? { id: q.topicId, nameTg: q.topic.nameTg, nameRu: q.topic.nameRu, subjectId: q.topic.subjectId, n: 0, score: 0 };
    t.n++; t.score += g.score; top.set(t.id, t);
  }
  if (attempts.length) await db.attempt.createMany({ data: attempts });

  // Полный пробный ММТ не меняет уровни тем и график пробных тестов: только баллы и рейтинг
  // Балл субтеста = доля набранных сырых баллов × максимум субтеста для специальности ученика; итог = сумма (из 500)
  if (exam.kind === "FULL") {
    const prof = await db.studentProfile.findUniqueOrThrow({ where: { userId: exam.userId } });
    const cs = await studentSubjects(prof);
    const order = new Map(cs.map((s) => [s.id, s.order]));
    const { layout, specialty } = await studentLayout(prof);
    const subjects = [...subj.values()];
    for (const s of subjects) {
      s.mmtMax = layout[(order.get(s.id) ?? 1) - 1];
      s.mmt = s.max ? ((s.points ?? 0) / s.max) * s.mmtMax : 0;
    }
    const fractions = new Map(subjects.map((s) => [s.id, s.max ? (s.points ?? 0) / s.max : 0]));
    const mmt = scoreWithLayout(fractions, order, layout);
    const report: ExamReport = {
      total: {
        n: items.length, score: attempts.reduce((a, b) => a + b.score, 0),
        points: subjects.reduce((a, s) => a + (s.points ?? 0), 0), max: subjects.reduce((a, s) => a + (s.max ?? 0), 0),
        mmt, mmtMax: FULL_EXAM.maxScore,
      },
      specialty: specialty ? { nameTg: specialty.nameTg, nameRu: specialty.nameRu } : null,
      subjects,
      topics: [...top.values()],
    };
    return db.exam.update({ where: { id: examId }, data: { score: mmt / FULL_EXAM.maxScore, report: JSON.stringify(report) } });
  }

  // Обновляем оценки тем
  const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId: exam.userId } });
  const subjects = await studentSubjects(profile);
  const states = await loadStates(exam.userId, subjects.flatMap((s) => s.topics.map((t) => t.id)));
  const updates = [];
  for (const s of subjects) {
    const sr = subj.get(s.id);
    const p = sr && sr.n ? sr.score / sr.n : null;
    for (const t of s.topics) {
      const st = states.get(t.id)!;
      const tr = top.get(t.id);
      let data: Record<string, unknown> | null = null;
      if (exam.kind === "DIAGNOSTIC") {
        if (st.status === "MASTERED") continue;
        if (tr) {
          const prior = p ?? 0.5;
          const est = (tr.score + 2 * prior) / (tr.n + 2); // сглаживание к уровню по предмету
          data = { estimate: est, evidence: st.evidence + tr.n, difficulty: est < 0.4 ? 1 : est < 0.7 ? 2 : 3 };
        } else if (p !== null) {
          const est = p * EXAM.untestedPenalty;
          data = { estimate: est, difficulty: est < 0.4 ? 1 : est < 0.7 ? 2 : 3 };
        }
      } else if (tr) {
        const acc = tr.score / tr.n;
        if (st.status === "MASTERED") {
          if (acc < 0.5) data = { status: "ACTIVE", needsReview: true, masteredAt: null, estimate: Math.min(st.estimate, 0.6), evidence: st.evidence + tr.n };
          else if (acc < 1) data = { needsReview: true, evidence: st.evidence + tr.n };
          else data = { evidence: st.evidence + tr.n };
        } else {
          data = { estimate: 0.6 * st.estimate + 0.4 * acc, evidence: st.evidence + tr.n };
        }
      }
      if (data) updates.push(db.topicState.update({ where: { userId_topicId: { userId: exam.userId, topicId: t.id } }, data }));
    }
  }
  await Promise.all(updates);

  const now = new Date();
  const nextDue = new Date(now.getTime() + EXAM.checkinDays * 86_400_000);
  await db.studentProfile.update({
    where: { userId: exam.userId },
    data: exam.kind === "DIAGNOSTIC"
      ? { diagnosticDoneAt: now, nextCheckinDue: nextDue, focus: "{}" }
      : { nextCheckinDue: nextDue },
  });

  const report: ExamReport = {
    total: { n: items.length, score: attempts.reduce((a, b) => a + b.score, 0) },
    subjects: [...subj.values()],
    topics: [...top.values()],
  };
  return db.exam.update({
    where: { id: examId },
    data: { score: items.length ? report.total.score / items.length : 0, report: JSON.stringify(report) },
  });
}
