// Симуляция ученика: диагностика → практика → освоение тем → пробный тест.
// Запуск: npx tsx --conditions=react-server scripts/simulate.ts
// Создаёт тестового пользователя (+992999999999) и удаляет его в конце.
import { db } from "../src/lib/db";
import { answerQuestion, nextQuestion } from "../src/lib/engine";
import { finishExam, loadExamForUser, saveExamAnswer, startExam } from "../src/lib/exams";
import { parseJSON } from "../src/lib/grading";
import { studentSubjects } from "../src/lib/student";

const PHONE = "992999999999";
// Аргументы: кластер (1–5), язык (tg|ru), число задач практики
const [CLUSTER, LANG, STEPS] = [Number(process.argv[2] ?? 1), process.argv[3] === "ru" ? "ru" : "tg", Number(process.argv[4] ?? 700)];
const skill = new Map<string, number>(); // «истинное» знание ученика по темам
const skillOf = (topicId: string) => {
  if (!skill.has(topicId)) skill.set(topicId, 0.25 + Math.random() * 0.6);
  return skill.get(topicId)!;
};

async function answerFor(questionId: string, correctProb: number) {
  const q = await db.question.findUniqueOrThrow({ where: { id: questionId } });
  const key = parseJSON<unknown>(q.answer, null);
  if (Math.random() < correctProb) return key;
  if (q.type === "SINGLE") return (Number(key) + 1) % 4;
  if (q.type === "MATCHING") return [0, 0, 0, 0];
  return "0";
}

async function main() {
  await db.user.deleteMany({ where: { phone: PHONE } });
  const user = await db.user.create({
    data: {
      phone: PHONE, name: "Sim", passwordHash: "-", role: "STUDENT",
      student: { create: { clusterId: CLUSTER, examLang: LANG, paidAt: new Date() } },
    },
  });

  console.log("next before diagnostic:", (await nextQuestion(user.id, "tajik")).kind);

  // Диагностика
  const exam = await startExam(user.id, "DIAGNOSTIC");
  const data = (await loadExamForUser(exam.id, user.id))!;
  console.log(`diagnostic: ${data.items.length} items`, Object.entries(data.items.reduce<Record<string, number>>((a, i) => ({ ...a, [i.subjectRu]: (a[i.subjectRu] ?? 0) + 1 }), {})));
  for (const it of data.items) {
    const q = await db.question.findUniqueOrThrow({ where: { id: it.question.id } });
    await saveExamAnswer(exam.id, user.id, it.order, await answerFor(q.id, skillOf(q.topicId)), 60_000);
  }
  const done = await finishExam(exam.id);
  console.log("diagnostic score:", Math.round((done.score ?? 0) * 100) + "%");

  const subjectIds = (await studentSubjects((await db.studentProfile.findUniqueOrThrow({ where: { userId: user.id } })))).map((x) => x.id);
  // Практика: знание растёт с каждой задачей по теме
  const events: string[] = [];
  const topicsSeen = new Map<string, number>();
  for (let i = 0; i < STEPS; i++) {
    // Ученик сам выбирает предмет: по 50 задач на каждый по очереди
    const subj = subjectIds[Math.floor(i / 50) % subjectIds.length];
    const n = await nextQuestion(user.id, subj);
    if (n.kind !== "question") { events.push(`#${i} ${n.kind}`); break; }
    const q = await db.question.findUniqueOrThrow({ where: { id: n.question.id }, include: { topic: true } });
    topicsSeen.set(q.topic.code, (topicsSeen.get(q.topic.code) ?? 0) + 1);
    const p = Math.min(0.97, skillOf(q.topicId) - (q.difficulty - 2) * 0.08);
    const r = await answerQuestion(user.id, { questionId: q.id, answer: await answerFor(q.id, p), timeMs: 45_000, mode: n.mode });
    skill.set(q.topicId, Math.min(0.97, skillOf(q.topicId) + 0.012)); // обучение
    if (r.masteredNow) events.push(`#${i} MASTERED ${q.topic.code} (focus=${n.topic.nameRu})`);
    if (r.reactivated) events.push(`#${i} REACTIVATED ${q.topic.code}`);
  }
  console.log(events.join("\n"));
  console.log("topics practiced:", [...topicsSeen.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12));
  const bySubject = new Map<string, number>();
  for (const [code, n] of topicsSeen) bySubject.set(code.split(".")[0], (bySubject.get(code.split(".")[0]) ?? 0) + n);
  console.log("practice by subject:", Object.fromEntries(bySubject));
  const states = await db.topicState.findMany({ where: { userId: user.id }, include: { topic: true } });
  console.log("mastered:", states.filter((s) => s.status === "MASTERED").length, "/", states.length);
  console.log("difficulties:", states.filter((s) => s.status !== "NEW").map((s) => `${s.topic.code}:${s.difficulty}`).join(" "));

  // Чек-ин
  await db.studentProfile.update({ where: { userId: user.id }, data: { nextCheckinDue: new Date(Date.now() - 1000) } });
  const blocked = await nextQuestion(user.id, subjectIds[0]);
  console.log("after 14 days:", blocked.kind, blocked.kind === "redirect" ? blocked.to : "");
  const ci = await startExam(user.id, "CHECKIN");
  const cd = (await loadExamForUser(ci.id, user.id))!;
  for (const it of cd.items) {
    const q = await db.question.findUniqueOrThrow({ where: { id: it.question.id } });
    await saveExamAnswer(ci.id, user.id, it.order, await answerFor(q.id, skillOf(q.topicId)), 50_000);
  }
  const cdone = await finishExam(ci.id);
  console.log(`checkin: ${cd.items.length} items, score ${Math.round((cdone.score ?? 0) * 100)}%`);
  console.log("next after checkin:", (await nextQuestion(user.id, subjectIds[0])).kind);

  await db.user.delete({ where: { id: user.id } });
}

main().finally(() => db.$disconnect());
