// Заполнение справочников: кластеры, предметы, темы, зависимости тем, администратор.
// Затем импортирует все JSON-файлы с задачами из data/questions/.
// Запуск: npm run db:seed (повторный запуск безопасен).
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import path from "node:path";
import { CLUSTERS, SUBJECTS } from "../src/data/taxonomy";
import { TARGET_SECONDS } from "../src/lib/constants";
import { applyExplanations } from "../scripts/explain_apply";
import { applyOverrides } from "../scripts/overrides_apply";
import { syncSpecialties } from "../scripts/specialties_sync";

const db = new PrismaClient();

async function main() {
  for (const s of SUBJECTS) {
    await db.subject.upsert({
      where: { id: s.id },
      create: { id: s.id, nameTg: s.tg, nameRu: s.ru, langMode: s.langMode },
      update: { nameTg: s.tg, nameRu: s.ru, langMode: s.langMode },
    });
    for (const [i, t] of s.topics.entries()) {
      await db.topic.upsert({
        where: { code: t.code },
        create: { code: t.code, subjectId: s.id, nameTg: t.tg, nameRu: t.ru, order: i, blueprint: t.bp },
        update: { subjectId: s.id, nameTg: t.tg, nameRu: t.ru, order: i, blueprint: t.bp },
      });
    }
  }
  const byCode = new Map((await db.topic.findMany()).map((t) => [t.code, t.id]));
  await db.topicPrereq.deleteMany();
  for (const s of SUBJECTS)
    for (const t of s.topics)
      for (const p of t.pre ?? []) {
        if (!byCode.has(p)) throw new Error(`Unknown prereq ${p} for ${t.code}`);
        await db.topicPrereq.create({ data: { topicId: byCode.get(t.code)!, prereqId: byCode.get(p)! } });
      }

  for (const c of CLUSTERS) {
    await db.cluster.upsert({
      where: { id: c.id },
      create: { id: c.id, nameTg: c.tg, nameRu: c.ru, minutes: c.minutes },
      update: { nameTg: c.tg, nameRu: c.ru, minutes: c.minutes },
    });
    await db.clusterSubject.deleteMany({ where: { clusterId: c.id } });
    for (const [i, slot] of c.subjects.entries()) {
      const variants = slot.split("|");
      for (const sid of variants) {
        const onlyLang = variants.length > 1 ? (sid === "ru_lit" ? "ru" : "tg") : null;
        await db.clusterSubject.create({ data: { clusterId: c.id, subjectId: sid, order: i + 1, weight: 1, onlyLang } });
      }
    }
  }

  const phone = process.env.ADMIN_PHONE ?? "992000000000";
  const password = process.env.ADMIN_PASSWORD ?? "admin12345";
  await db.user.upsert({
    where: { phone },
    create: { phone, name: "Admin", role: "ADMIN", passwordHash: await bcrypt.hash(password, 10) },
    update: { role: "ADMIN" },
  });
  console.log(`Справочники готовы. Админ: +${phone}`);

  // Специальности и максимумы баллов субтестов А1–А4 (stat.ntc.tj, ИМД-2023): без аббревиатур вузов и без повторов
  await syncSpecialties(db);

  // Импорт задач. С флагом --reset-ntc сначала удаляются задачи из сборников ntc.tj (вместе с ответами учеников на них)
  if (process.argv.includes("--reset-ntc")) {
    const r = await db.question.deleteMany({ where: { sourceRef: { startsWith: "ntc.tj" } } });
    console.log(`Удалено задач ntc.tj: ${r.count}`);
  }
  const dir = path.join(process.cwd(), "data", "questions");
  if (!fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    const payload = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as { questions: Record<string, unknown>[] };
    let created = 0;
    let skipped = 0;
    // Дубликаты определяем по ссылке на источник (номер задачи в сборнике) и языку
    const existing = new Set(
      (await db.question.findMany({ where: { sourceRef: { not: null } }, select: { sourceRef: true, lang: true } })).map((x) => `${x.lang}|${x.sourceRef}`),
    );
    const rows = [];
    for (const q of payload.questions) {
      const topicId = byCode.get(String(q.topic));
      const lang = String(q.lang ?? "tg");
      if (!topicId || (q.sourceRef && existing.has(`${lang}|${q.sourceRef}`))) { skipped++; continue; }
      const type = String(q.type);
      const explanation = String(q.explanation ?? "");
      rows.push({
        topicId, type, lang, stem: String(q.stem), difficulty: Number(q.difficulty ?? 2),
        options: JSON.stringify(type === "OPEN" ? [] : q.options ?? []),
        answer: JSON.stringify(type === "OPEN" ? String(q.answer) : q.answer),
        explanation, explanationStatus: String(q.explanationStatus ?? (explanation ? "DRAFT" : "NONE")),
        explanationRu: q.explanationRu ? String(q.explanationRu) : null,
        source: String(q.source ?? "PAST"), sourceRef: q.sourceRef ? String(q.sourceRef) : null,
        status: String(q.status ?? "PENDING"), reviewNote: q.reviewNote ? String(q.reviewNote) : null,
        imageUrl: q.imageUrl ? String(q.imageUrl) : null, imageMode: q.imageUrl ? String(q.imageMode ?? "NONE") : "NONE",
        targetSeconds: TARGET_SECONDS[type] ?? 90,
      });
    }
    for (let i = 0; i < rows.length; i += 500) {
      created += (await db.question.createMany({ data: rows.slice(i, i + 500) })).count;
    }
    console.log(`${f}: создано ${created}, пропущено ${skipped}`);
  }
}

main()
  .then(async () => console.log(`Объяснения из data/explanations: записано ${await applyExplanations(db)}`))
  .then(async () => console.log(`Исправления из data/overrides.json: ${await applyOverrides(db)}`))
  .finally(() => db.$disconnect());
