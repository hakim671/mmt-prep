// Покрытие банка задач: сколько одобренных задач по каждой теме и языку.
// Запуск: npx tsx scripts/coverage.ts
import { db } from "../src/lib/db";

async function main() {
  const topics = await db.topic.findMany({ include: { subject: true }, orderBy: [{ subjectId: "asc" }, { order: "asc" }] });
  const counts = await db.question.groupBy({ by: ["topicId", "lang"], where: { status: "APPROVED" }, _count: { _all: true } });
  const c = new Map(counts.map((r) => [`${r.topicId}|${r.lang}`, r._count._all]));
  const low: string[] = [];
  let cur = "";
  for (const t of topics) {
    const langs = t.subject.langMode === "tg" ? ["tg"] : t.subject.langMode === "ru" ? ["ru"] : t.subject.langMode === "foreign" ? ["en"] : ["tg", "ru"];
    const vals = langs.map((l) => `${l}:${c.get(`${t.id}|${l}`) ?? 0}`);
    if (t.subjectId !== cur) { cur = t.subjectId; console.log(`\n${t.subject.nameRu}`); }
    console.log(`  ${t.code.padEnd(22)} ${vals.join("  ")}`);
    langs.forEach((l) => { if ((c.get(`${t.id}|${l}`) ?? 0) < 15) low.push(`${t.code}/${l}`); });
  }
  console.log(`\nТемы с < 15 задачами: ${low.length}\n${low.join(", ")}`);
}
main().finally(() => db.$disconnect());
