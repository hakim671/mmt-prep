import "server-only";
import type { TopicState } from "@prisma/client";
import { db } from "./db";
import { MASTERY, PRACTICE } from "./constants";
import { grade, parseJSON, publicQuestion } from "./grading";
import { contentLangs, nextStep, studentSubjects, type StudentSubject } from "./student";
import { theoryLangs } from "./theory";

// ───────────────────────── Состояния тем ─────────────────────────

export async function loadStates(userId: string, topicIds: string[]) {
  const existing = await db.topicState.findMany({ where: { userId, topicId: { in: topicIds } } });
  const have = new Set(existing.map((s) => s.topicId));
  const missing = topicIds.filter((id) => !have.has(id));
  if (missing.length) {
    await db.topicState.createMany({ data: missing.map((topicId) => ({ userId, topicId })) });
    existing.push(...(await db.topicState.findMany({ where: { userId, topicId: { in: missing } } })));
  }
  return new Map(existing.map((s) => [s.topicId, s]));
}

const isStrong = (s: TopicState | undefined) => !s || s.status === "MASTERED" || (s.estimate >= 0.75 && s.evidence > 0);

/** Сколько баллов ученик потенциально «теряет» на теме: вес предмета × вес темы × (1 − уровень). */
export const topicPriority = (blueprint: number, subjectWeight: number, s: TopicState) =>
  subjectWeight * blueprint * (1 - s.estimate) * (s.needsReview ? 1.5 : 1);

/**
 * Выбор следующей фокус-темы: максимальный потенциальный прирост баллов,
 * но только среди тем, у которых освоены «базовые» темы (prereqs).
 * Приоритет заблокированной темы переносится на её слабые базовые темы — сначала чиним фундамент.
 */
export function choosePrimary(subjects: StudentSubject[], states: Map<string, TopicState>, available?: Set<string>): string | null {
  const all = subjects.flatMap((s) => s.topics.map((t) => ({ t, w: s.weight })));
  // Тема без одобренных задач не может быть фокусом (иначе ученик застрянет)
  const open = all.filter(({ t }) => states.get(t.id)?.status !== "MASTERED" && (!available || available.has(t.id)));
  if (!open.length) return null;

  const score = new Map<string, number>();
  for (const { t, w } of open) score.set(t.id, topicPriority(t.blueprint, w, states.get(t.id)!));

  const isUnlocked = (t: (typeof all)[number]["t"]) => t.prereqs.every((p) => isStrong(states.get(p.prereqId)));
  for (const { t } of open) {
    if (isUnlocked(t)) continue;
    const weak = t.prereqs.filter((p) => !isStrong(states.get(p.prereqId)));
    for (const p of weak) if (score.has(p.prereqId)) score.set(p.prereqId, score.get(p.prereqId)! + (score.get(t.id)! * 0.5) / weak.length);
  }
  const unlocked = open.filter(({ t }) => isUnlocked(t));
  const pool = unlocked.length ? unlocked : open;
  pool.sort((a, b) => score.get(b.t.id)! - score.get(a.t.id)!);
  return pool[0].t.id;
}

// ───────────────────────── Подбор вопроса ─────────────────────────

export async function pickQuestion(opts: {
  userId: string; topicId: string; langs: string[]; difficulty: number; exclude?: Set<string>; preferType?: string; onlyType?: string;
}) {
  // Сначала задачи на языке ученика; если их слишком мало — добавляем задачи на запасном языке
  let qs = await db.question.findMany({
    where: { topicId: opts.topicId, status: "APPROVED", lang: opts.langs[0] },
    select: { id: true, difficulty: true, source: true, type: true },
  });
  if (qs.length < PRACTICE.minTopicQuestions && opts.langs.length > 1) {
    qs = await db.question.findMany({
      where: { topicId: opts.topicId, status: "APPROVED", lang: { in: opts.langs } },
      select: { id: true, difficulty: true, source: true, type: true },
    });
  }
  const pool = qs.filter((q) => !opts.exclude?.has(q.id) && (!opts.onlyType || q.type === opts.onlyType));
  if (!pool.length) return null;

  const recent = await db.attempt.findMany({
    where: { userId: opts.userId, topicId: opts.topicId },
    orderBy: { createdAt: "desc" },
    select: { questionId: true },
    take: 300,
  });
  const seenRank = new Map<string, number>();
  recent.forEach((a, i) => { if (!seenRank.has(a.questionId)) seenRank.set(a.questionId, i); });

  const wantPast = Math.random() < PRACTICE.pastShare;
  const hasBoth = pool.some((q) => q.source === "PAST") && pool.some((q) => q.source === "GENERATED");

  let best = pool[0];
  let bestCost = Infinity;
  for (const q of pool) {
    const r = seenRank.get(q.id);
    const seenCost = r === undefined ? 0 : 1000 - Math.min(r, 900); // невиденные — первыми, затем давно виденные
    const diffCost = Math.abs(q.difficulty - opts.difficulty) * 10;
    const srcCost = hasBoth && (q.source === "PAST") !== wantPast ? 5 : 0;
    const typeCost = opts.preferType && q.type !== opts.preferType ? 2 : 0;
    const cost = seenCost + diffCost + srcCost + typeCost + Math.random();
    if (cost < bestCost) { bestCost = cost; best = q; }
  }
  return db.question.findUniqueOrThrow({ where: { id: best.id } });
}

// ───────────────────────── Статистика окна ─────────────────────────

export async function windowStats(userId: string, topicId: string, size: number = MASTERY.window) {
  const last = await db.attempt.findMany({
    where: { userId, topicId, mode: { in: ["PRACTICE", "REVIEW"] } },
    orderBy: { createdAt: "desc" },
    take: size,
    select: { correct: true },
  });
  const correct = last.filter((a) => a.correct).length;
  return { size, count: last.length, correct, accuracy: last.length ? correct / last.length : 0 };
}

async function masteryRule(userId: string, topicId: string, evidence: number) {
  const exam = await db.attempt.findMany({
    where: { userId, topicId, mode: { in: ["DIAGNOSTIC", "CHECKIN"] } },
    select: { score: true },
  });
  const examAcc = exam.length ? exam.reduce((s, a) => s + a.score, 0) / exam.length : 0;
  const fast = evidence >= MASTERY.fastMinEvidence && exam.length >= MASTERY.fastMinEvidence && examAcc >= MASTERY.fastPrior;
  return fast
    ? { window: MASTERY.fastWindow, threshold: MASTERY.fastThreshold, minHard: MASTERY.fastMinHard, fast }
    : { window: MASTERY.window, threshold: MASTERY.threshold, minHard: MASTERY.minHard, fast };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
};

// ───────────────────────── Следующий вопрос ─────────────────────────

export type NextResult =
  | { kind: "redirect"; to: string }
  | { kind: "empty"; topicId: string | null }
  | {
      kind: "question";
      mode: "PRACTICE" | "REVIEW";
      question: ReturnType<typeof publicQuestion>;
      topic: { id: string; code: string; hasTheory: boolean; nameTg: string; nameRu: string; subjectTg: string; subjectRu: string; status: string; difficulty: number };
      stats: { size: number; count: number; correct: number; accuracy: number };
      transition: boolean;
      completed: boolean;
    };

type Focus = Record<string, { primary: string | null; prev: string | null; left: number }>;
export const parseFocus = (s: string | null | undefined): Focus => parseJSON<Focus>(s, {});

/**
 * Следующая задача по ВЫБРАННОМУ учеником предмету.
 * Ученик решает, какой предмет тренировать; система — какую тему и какую задачу внутри предмета.
 */
export async function nextQuestion(userId: string, subjectId: string): Promise<NextResult> {
  const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId } });
  const gate = nextStep(profile);
  if (gate) return { kind: "redirect", to: gate };

  const all = await studentSubjects(profile);
  const subject = all.find((x) => x.id === subjectId);
  if (!subject) return { kind: "redirect", to: "/practice" };
  const subjects = [subject];
  const topics = new Map(subject.topics.map((t) => [t.id, { t, s: subject }] as const));
  const states = await loadStates(userId, [...topics.keys()]);

  const available = await availableTopics(subjects, profile.examLang);
  const focusAll = parseFocus(profile.focus);
  const f = focusAll[subjectId] ?? { primary: null, prev: null, left: 0 };
  let primary = f.primary && available.has(f.primary) ? f.primary : null;
  let prev = f.prev;
  let transitionLeft = f.left;
  if (!primary || states.get(primary)?.status === "MASTERED") {
    const chosen = choosePrimary(subjects, states, available);
    if (primary && chosen !== primary) { prev = primary; transitionLeft = PRACTICE.transitionLength; }
    primary = chosen;
    focusAll[subjectId] = { primary, prev, left: transitionLeft };
    await db.studentProfile.update({ where: { userId }, data: { focus: JSON.stringify(focusAll) } });
  }

  const mastered = [...states.values()].filter((s) => s.status === "MASTERED" && topics.has(s.topicId));
  const candidates: { topicId: string; mode: "PRACTICE" | "REVIEW" }[] = [];

  if (primary) {
    const share = PRACTICE.transitionEnd + (PRACTICE.transitionStart - PRACTICE.transitionEnd) * (transitionLeft / PRACTICE.transitionLength);
    if (transitionLeft > 0 && prev && topics.has(prev) && Math.random() < share) candidates.push({ topicId: prev, mode: "REVIEW" });
    else if (mastered.length && Math.random() < PRACTICE.reviewShare) candidates.push({ topicId: pickReview(mastered), mode: "REVIEW" });
    candidates.push({ topicId: primary, mode: "PRACTICE" });
  } else if (mastered.length) {
    // Всё освоено — режим поддерживающего повторения
    candidates.push({ topicId: pickReview(mastered), mode: "REVIEW" });
  }

  for (const c of candidates) {
    const { s } = topics.get(c.topicId)!;
    const st = states.get(c.topicId)!;
    const q = await pickQuestion({
      userId, topicId: c.topicId, langs: contentLangs(s, profile.examLang), difficulty: c.mode === "PRACTICE" ? st.difficulty : 2,
    });
    if (!q) continue;
    const statsTopic = primary ?? c.topicId;
    const stats = await windowStats(userId, statsTopic);
    const focus = topics.get(statsTopic)!;
    const fst = states.get(statsTopic)!;
    return {
      kind: "question",
      mode: c.mode,
      question: publicQuestion(q),
      topic: {
        id: focus.t.id, code: focus.t.code, hasTheory: theoryLangs(focus.s.id, focus.t.code).length > 0, nameTg: focus.t.nameTg, nameRu: focus.t.nameRu, subjectTg: focus.s.nameTg, subjectRu: focus.s.nameRu,
        status: fst.status, difficulty: fst.difficulty,
      },
      stats,
      transition: transitionLeft > 0,
      completed: !!profile.completedAt,
    };
  }
  return { kind: "empty", topicId: primary };
}

/** Сводка по предметам для экрана выбора: прогресс, точность, слабые темы. */
export async function subjectOverview(userId: string) {
  const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId } });
  const subjects = await studentSubjects(profile);
  const available = await availableTopics(subjects, profile.examLang);
  const states = await loadStates(userId, subjects.flatMap((s) => s.topics.map((t) => t.id)));
  const focus = parseFocus(profile.focus);
  const out = [];
  for (const s of subjects) {
    const ts = s.topics.filter((t) => available.has(t.id));
    const ids = ts.map((t) => t.id);
    const recent = await db.attempt.findMany({
      where: { userId, topicId: { in: ids }, mode: { in: ["PRACTICE", "REVIEW"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: { correct: true },
    });
    const weak = ts
      .filter((t) => states.get(t.id)?.status !== "MASTERED")
      .sort((a, b) => topicPriority(b.blueprint, s.weight, states.get(b.id)!) - topicPriority(a.blueprint, s.weight, states.get(a.id)!))
      .slice(0, 3);
    const est = ts.length ? ts.reduce((a, t) => a + (states.get(t.id)!.status === "MASTERED" ? 1 : states.get(t.id)!.estimate), 0) / ts.length : 0;
    const cur = focus[s.id]?.primary ? s.topics.find((t) => t.id === focus[s.id]!.primary) : null;
    out.push({
      id: s.id, nameTg: s.nameTg, nameRu: s.nameRu,
      total: ts.length,
      mastered: ts.filter((t) => states.get(t.id)?.status === "MASTERED").length,
      level: est,
      recentAccuracy: recent.length ? recent.filter((a) => a.correct).length / recent.length : null,
      solved: recent.length,
      current: cur ? { nameTg: cur.nameTg, nameRu: cur.nameRu } : null,
      weak: weak.map((t) => ({ nameTg: t.nameTg, nameRu: t.nameRu })),
    });
  }
  return out;
}

/** Темы, по которым есть одобренные задачи на языке ученика. */
export async function availableTopics(subjects: StudentSubject[], examLang: string) {
  const out = new Set<string>();
  for (const s of subjects) {
    const rows = await db.question.groupBy({
      by: ["topicId"],
      where: { status: "APPROVED", lang: { in: contentLangs(s, examLang) }, topicId: { in: s.topics.map((t) => t.id) } },
      _count: { _all: true },
    });
    // Слишком мало задач — ученик просто запомнит ответы, поэтому такую тему не назначаем
    rows.filter((r) => r._count._all >= PRACTICE.minTopicQuestions).forEach((r) => out.add(r.topicId));
  }
  return out;
}

function pickReview(mastered: TopicState[]) {
  const needs = mastered.filter((s) => s.needsReview);
  if (needs.length) return needs[0].topicId;
  return [...mastered].sort((a, b) => (a.lastSeenAt?.getTime() ?? 0) - (b.lastSeenAt?.getTime() ?? 0))[0].topicId;
}

// ───────────────────────── Ответ ─────────────────────────

export async function answerQuestion(userId: string, input: { questionId: string; answer: unknown; timeMs: number; mode: string }) {
  const profile = await db.studentProfile.findUniqueOrThrow({ where: { userId } });
  if (nextStep(profile)) throw new Error("NOT_ALLOWED");
  const q = await db.question.findUniqueOrThrow({ where: { id: input.questionId } });
  const mode = input.mode === "REVIEW" ? "REVIEW" : "PRACTICE";
  const g = grade(q.type, q.answer, input.answer);
  const timeMs = Math.max(0, Math.min(Math.round(input.timeMs || 0), PRACTICE.maxTimeMs));

  await db.attempt.create({
    data: {
      userId, questionId: q.id, topicId: q.topicId, mode, difficulty: q.difficulty,
      answer: JSON.stringify(input.answer ?? null), correct: g.correct, score: g.score, timeMs,
    },
  });

  const s = (await loadStates(userId, [q.topicId])).get(q.topicId)!;
  const data: Partial<TopicState> = {
    estimate: s.estimate + 0.15 * (g.score - s.estimate),
    lastSeenAt: new Date(),
  };
  let masteredNow = false;
  let reactivated = false;

  if (mode === "PRACTICE") {
    if (s.status === "NEW") data.status = "ACTIVE";
    // Адаптация сложности: ошибки подряд → проще, серия правильных → сложнее
    const lastN = await db.attempt.findMany({
      where: { userId, topicId: q.topicId, mode: "PRACTICE" },
      orderBy: { createdAt: "desc" },
      take: Math.max(PRACTICE.diffDownAfterWrong, PRACTICE.diffUpAfterRight),
      select: { correct: true, difficulty: true },
    });
    const down = lastN.slice(0, PRACTICE.diffDownAfterWrong);
    const up = lastN.slice(0, PRACTICE.diffUpAfterRight);
    if (down.length === PRACTICE.diffDownAfterWrong && down.every((a) => !a.correct)) data.difficulty = Math.max(1, s.difficulty - 1);
    else if (up.length === PRACTICE.diffUpAfterRight && up.every((a) => a.correct && a.difficulty >= s.difficulty))
      data.difficulty = Math.min(3, s.difficulty + 1);
  }

  if (s.status !== "MASTERED") {
    const rule = await masteryRule(userId, q.topicId, s.evidence);
    const win = await db.attempt.findMany({
      where: { userId, topicId: q.topicId, mode: { in: ["PRACTICE", "REVIEW"] } },
      orderBy: { createdAt: "desc" },
      take: rule.window,
      include: { question: { select: { targetSeconds: true } } },
    });
    if (win.length >= rule.window) {
      const acc = win.filter((a) => a.correct).length / win.length;
      const hard = win.filter((a) => a.difficulty >= 2).length;
      const timeOk = median(win.map((a) => a.timeMs)) <= median(win.map((a) => a.question.targetSeconds * 1000)) * MASTERY.timeFactor;
      if (acc > rule.threshold && hard >= rule.minHard && timeOk) {
        Object.assign(data, { status: "MASTERED", masteredAt: new Date(), needsReview: false });
        masteredNow = true;
      }
    }
  } else if (mode === "REVIEW") {
    const rev = await db.attempt.findMany({
      where: { userId, topicId: q.topicId, mode: "REVIEW", createdAt: { gte: s.masteredAt ?? new Date(0) } },
      orderBy: { createdAt: "desc" },
      take: PRACTICE.reviewFailWindow,
      select: { correct: true },
    });
    if (rev.length >= PRACTICE.reviewFailWindow && rev.filter((a) => a.correct).length / rev.length < PRACTICE.reviewFailThreshold) {
      Object.assign(data, { status: "ACTIVE", needsReview: true, masteredAt: null });
      reactivated = true;
    } else if (g.correct && s.needsReview) data.needsReview = false;
  }

  await db.topicState.update({ where: { userId_topicId: { userId, topicId: q.topicId } }, data });

  const profileUpdate: Record<string, unknown> = {};
  const topicRow = await db.topic.findUniqueOrThrow({ where: { id: q.topicId }, select: { subjectId: true } });
  const focusAll = parseFocus(profile.focus);
  const fs = focusAll[topicRow.subjectId];
  if (fs && fs.left > 0) { fs.left -= 1; profileUpdate.focus = JSON.stringify(focusAll); }
  let completedNow = false;
  if (masteredNow && !profile.completedAt) {
    // Конец подготовки: освоены все темы, по которым в банке достаточно задач
    const subjects = await studentSubjects(profile);
    const ids = [...(await availableTopics(subjects, profile.examLang))];
    const left = await db.topicState.count({ where: { userId, topicId: { in: ids }, NOT: { status: "MASTERED" } } });
    const tracked = await db.topicState.count({ where: { userId, topicId: { in: ids } } });
    if (ids.length > 0 && left === 0 && tracked === ids.length) { profileUpdate.completedAt = new Date(); completedNow = true; }
  }
  if (Object.keys(profileUpdate).length) await db.studentProfile.update({ where: { userId }, data: profileUpdate });

  // APPROVED — проверено админом; AUTO — написано моделью и сверено с официальным ключом
  const text = q.lang === "en" && profile.examLang === "ru" && q.explanationRu ? q.explanationRu : q.explanation;
  const showExpl = !g.correct && ["APPROVED", "AUTO"].includes(q.explanationStatus) && text.trim() !== "";
  return {
    correct: g.correct,
    score: g.score,
    correctAnswer: g.correct ? null : parseJSON<unknown>(q.answer, null),
    explanation: showExpl ? text : null,
    masteredNow,
    reactivated,
    completedNow,
  };
}
