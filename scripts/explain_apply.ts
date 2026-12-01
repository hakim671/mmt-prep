// Запись объяснений из data/explanations/*.json в базу (повторный запуск безопасен; вызывается и из seed).
// Формат файла: { "<ключ задачи, напр. 'biology · SINGLE #12'>": { "tg": "...", "ru": "...", "en_ru": "..." } }
// Ответы взяты из официального ключа, объяснение написано под этот ответ → статус AUTO (виден ученикам).
// Объяснения, которые уже одобрил или исправил админ (APPROVED), не перезаписываются.
import fs from "node:fs";
import path from "node:path";
import type { PrismaClient } from "@prisma/client";

export async function applyExplanations(db: PrismaClient, dir = path.join("data", "explanations")) {
  if (!fs.existsSync(dir)) return 0;
  let updated = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json")).sort()) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")) as Record<string, Record<string, string>>;
    for (const [k, langs] of Object.entries(data)) {
      for (const [lang, text] of Object.entries(langs)) {
        if (lang === "en_ru" || !text?.trim()) continue;
        const r = await db.question.updateMany({
          where: { sourceRef: { endsWith: k }, lang, explanationStatus: { not: "APPROVED" } },
          data: {
            explanation: text.trim(),
            explanationStatus: "AUTO",
            ...(lang === "en" && langs.en_ru ? { explanationRu: langs.en_ru.trim() } : {}),
          },
        });
        updated += r.count;
      }
    }
  }
  return updated;
}

// Запуск напрямую: npx tsx scripts/explain_apply.ts
if (process.argv[1]?.endsWith("explain_apply.ts")) {
  (async () => {
    const { db } = await import("../src/lib/db");
    console.log(`объяснений записано: ${await applyExplanations(db)}`);
    await db.$disconnect();
  })();
}
