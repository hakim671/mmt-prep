// Исправления ошибок официальных сборников (data/overrides.json). Вызывается из seed; можно запускать отдельно:
//   npx tsx scripts/overrides_apply.ts
import fs from "node:fs";
import type { PrismaClient } from "@prisma/client";

type Fix = { stem?: string; options?: unknown; answer?: unknown; explanation?: string };

export async function applyOverrides(db: PrismaClient, file = "data/overrides.json") {
  if (!fs.existsSync(file)) return 0;
  const data = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, Record<string, Fix | string>>;
  let n = 0;
  for (const [k, entry] of Object.entries(data)) {
    if (k.startsWith("_")) continue;
    for (const [lang, fix] of Object.entries(entry)) {
      if (typeof fix !== "object") continue;
      const r = await db.question.updateMany({
        where: { sourceRef: { endsWith: k }, lang },
        data: {
          ...(fix.stem ? { stem: fix.stem } : {}),
          ...(fix.options ? { options: JSON.stringify(fix.options), imageMode: "NONE" } : {}),
          ...(fix.answer !== undefined ? { answer: JSON.stringify(fix.answer) } : {}),
          ...(fix.explanation ? { explanation: fix.explanation, explanationStatus: "AUTO" } : {}),
          reviewNote: `Исправлено: ${String(entry.reason ?? "ошибка в сборнике")}`,
        },
      });
      n += r.count;
    }
  }
  return n;
}

if (process.argv[1]?.endsWith("overrides_apply.ts")) {
  (async () => {
    const { db } = await import("../src/lib/db");
    console.log(`исправлено задач: ${await applyOverrides(db)}`);
    await db.$disconnect();
  })();
}
