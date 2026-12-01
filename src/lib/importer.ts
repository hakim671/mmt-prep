import "server-only";
import { z } from "zod";
import { db } from "./db";
import { TARGET_SECONDS } from "./constants";

// Формат файла импорта (его создаёт scripts/parse_ntc.py или пишется вручную):
// { "questions": [ { "topic": "math.trig", "type": "SINGLE", "lang": "tg", "stem": "...",
//     "options": ["..","..","..",".."], "answer": 2, "explanation": "", "difficulty": 2,
//     "source": "PAST", "sourceRef": "ntc.tj 2026 #12", "status": "APPROVED" } ] }

const Item = z.object({
  topic: z.string(),
  type: z.enum(["SINGLE", "MATCHING", "OPEN"]),
  lang: z.enum(["tg", "ru", "en"]).default("tg"),
  stem: z.string().min(1),
  options: z.unknown().default([]),
  answer: z.unknown(),
  explanation: z.string().default(""),
  explanationStatus: z.enum(["NONE", "DRAFT", "APPROVED"]).optional(),
  difficulty: z.number().int().min(1).max(3).default(2),
  source: z.enum(["PAST", "GENERATED"]).default("PAST"),
  sourceRef: z.string().optional(),
  status: z.enum(["PENDING", "APPROVED", "REJECTED"]).default("PENDING"),
  reviewNote: z.string().optional(),
  imageUrl: z.string().optional(),
  imageMode: z.enum(["NONE", "FULL"]).default("NONE"),
});

function validShape(type: string, options: unknown, answer: unknown, imageFull = false) {
  if (type === "SINGLE") return (imageFull || (Array.isArray(options) && options.length === 4)) && Number.isInteger(answer) && (answer as number) >= 0 && (answer as number) <= 3;
  if (type === "MATCHING") {
    const o = options as { left?: unknown[]; right?: unknown[] };
    const okOpts = imageFull || (!!o && Array.isArray(o.left) && Array.isArray(o.right) && o.left.length === 4 && o.right.length === 5);
    return okOpts && Array.isArray(answer) && answer.length === 4 && answer.every((x) => Number.isInteger(x) && x >= 0 && x <= 4);
  }
  return /^\d+$/.test(String(answer ?? "").trim());
}

export async function importQuestions(payload: unknown) {
  const list = z.object({ questions: z.array(z.unknown()) }).parse(payload).questions;
  const topics = new Map((await db.topic.findMany({ select: { id: true, code: true } })).map((t) => [t.code, t.id]));
  let created = 0;
  let skipped = 0;
  const errors: string[] = [];
  for (const [i, raw] of list.entries()) {
    const r = Item.safeParse(raw);
    if (!r.success) { errors.push(`#${i}: ${r.error.issues[0]?.message}`); continue; }
    const q = r.data;
    const topicId = topics.get(q.topic);
    if (!topicId) { errors.push(`#${i}: unknown topic ${q.topic}`); continue; }
    const answer = q.type === "OPEN" ? String(q.answer).trim() : q.answer;
    if (!validShape(q.type, q.options, answer, q.imageMode === "FULL" && !!q.imageUrl)) { errors.push(`#${i}: bad options/answer for ${q.type}`); continue; }
    const options = JSON.stringify(q.type === "OPEN" ? [] : q.options);
    const dup = await db.question.findFirst({ where: { topicId, lang: q.lang, stem: q.stem, options }, select: { id: true } });
    if (dup) { skipped++; continue; }
    await db.question.create({
      data: {
        topicId, type: q.type, lang: q.lang, stem: q.stem, difficulty: q.difficulty,
        options, answer: JSON.stringify(answer),
        explanation: q.explanation, explanationStatus: q.explanationStatus ?? (q.explanation.trim() ? "DRAFT" : "NONE"),
        source: q.source, sourceRef: q.sourceRef, status: q.status, reviewNote: q.reviewNote, imageUrl: q.imageUrl, imageMode: q.imageUrl ? q.imageMode : "NONE",
        targetSeconds: TARGET_SECONDS[q.type],
      },
    });
    created++;
  }
  return { created, skipped, errors };
}
