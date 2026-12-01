// Выгрузка порции задач ММТ без объяснения — чтобы написать объяснения вручную (Claude в сессии или админ).
//   npx tsx scripts/explain_export.ts <предмет> <сколько пар> [--images]
// Пары: таджикская задача + её русский двойник (тот же номер в сборнике). Ответ — из официального ключа.
// Результат: data/explanations/_todo_<предмет>.txt
import fs from "node:fs";
import { db } from "../src/lib/db";
import { parseJSON } from "../src/lib/grading";

const L = ["A", "B", "C", "D"];
const [subject, countArg] = process.argv.slice(2);
const withImages = process.argv.includes("--images");

const key = (ref: string | null) => (ref ?? "").split("·").slice(1).join("·").trim(); // «biology · SINGLE #12»

function fmt(q: { type: string; stem: string; options: string; answer: string; imageUrl: string | null; imageMode: string }) {
  const o = parseJSON<unknown>(q.options, []);
  const a = parseJSON<unknown>(q.answer, null);
  if (q.imageMode === "FULL") return `[картинка ${q.imageUrl}] ответ: ${q.type === "SINGLE" ? L[Number(a)] : JSON.stringify(a)}`;
  if (q.type === "SINGLE") return `${q.stem}\n  ${(o as string[]).map((x, i) => `${L[i]}) ${x}`).join(" | ")}\n  ОТВЕТ: ${L[Number(a)]}`;
  if (q.type === "MATCHING") {
    const m = o as { left: string[]; right: string[] };
    return `${q.stem}\n  ${m.left.map((x, i) => `${L[i]}) ${x}`).join(" | ")}\n  ${m.right.map((x, i) => `${i + 1}) ${x}`).join(" | ")}\n  ОТВЕТ: ${(a as number[]).map((r, i) => `${L[i]}-${r + 1}`).join(", ")}`;
  }
  return `${q.stem}\n  ОТВЕТ: ${a}`;
}

(async () => {
  const qs = await db.question.findMany({
    where: { source: "PAST", explanationStatus: "NONE", topic: { subjectId: subject }, ...(withImages ? {} : { imageMode: "NONE" }) },
    select: { id: true, lang: true, type: true, stem: true, options: true, answer: true, imageUrl: true, imageMode: true, sourceRef: true },
  });
  const byKey = new Map<string, Record<string, (typeof qs)[number]>>();
  for (const q of qs) {
    const k = key(q.sourceRef);
    byKey.set(k, { ...(byKey.get(k) ?? {}), [q.lang]: q });
  }
  const num = (k: string) => Number(k.split("#")[1]) || 0;
  const keys = [...byKey.keys()].sort((a, b) => a.split("#")[0].localeCompare(b.split("#")[0]) || num(a) - num(b)).slice(0, Number(countArg) || 100);
  const out: string[] = [];
  for (const k of keys) {
    const p = byKey.get(k)!;
    out.push(`### ${k}`);
    for (const lang of ["tg", "ru", "en"]) if (p[lang]) out.push(`[${lang}] ${fmt(p[lang])}`);
  }
  fs.mkdirSync("data/explanations", { recursive: true });
  fs.writeFileSync(`data/explanations/_todo_${subject}.txt`, out.join("\n"));
  console.log(`без объяснения (${subject}): ${byKey.size} пар/задач; выгружено ${keys.length} → data/explanations/_todo_${subject}.txt`);
  await db.$disconnect();
})();
