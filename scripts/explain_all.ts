// Объяснения ко всем задачам через Message Batches API (в 2 раза дешевле обычных запросов).
//
//   npx tsx scripts/explain_all.ts plan                 — сколько задач и примерная стоимость (ключ не нужен)
//   npx tsx scripts/explain_all.ts submit [--subject math] [--limit 100]
//                                                       — отправить пакеты (задачи без объяснения)
//   npx tsx scripts/explain_all.ts status               — статус отправленных пакетов
//   npx tsx scripts/explain_all.ts collect              — забрать готовые объяснения в базу
//
// Модель получает задачу (картинку, если задача на картинке) и официальный ответ из ключа,
// сначала решает сама, затем пишет короткое понятное объяснение.
// Совпало с ключом → статус AUTO (ученики видят сразу). Не совпало → DRAFT + пометка для проверки админом.
import Anthropic from "@anthropic-ai/sdk";
import fs from "node:fs";
import path from "node:path";
import { db } from "../src/lib/db";
import { parseJSON } from "../src/lib/grading";

const MODEL = process.env.EXPLAIN_MODEL ?? "claude-opus-5-5";
const STATE = path.join("data", "explain_batches.json");
const BATCH_SIZE = 2000; // запросов в одном пакете (с картинками укладывается в лимит 256 МБ)
const HEAVY = new Set(["math", "physics", "chemistry"]); // здесь нужны вычисления — больше «думаем»
const L = ["A", "B", "C", "D"];
const LANG_NAME: Record<string, string> = { tg: "Tajik (Cyrillic script)", ru: "Russian" };

const SYSTEM = `You write explanations for students preparing for Tajikistan's national university entrance exam (ММТ).
The student has just answered this exam question wrongly and will read your explanation right after.

First solve the question yourself. Then compare with the official answer from the answer key.
Set "agree" to true if your solution gives the official answer, false if you believe the official answer is wrong.
Always explain the OFFICIAL answer.

The explanation must be understandable to anyone, even a weak student, and SHORT:
- at most 4 short lines, about 60 words in total;
- line 1: the rule, fact or idea needed, in plain everyday words;
- then the shortest way to the answer: the key steps with the actual numbers, or the key fact;
- for multiple choice, if it helps, one short line on why the most tempting wrong option is wrong.
No greetings, do not restate the question, no headings, no bold, no lists with more than 4 items.
Write math in LaTeX between $...$ (for example $\\frac{1}{2}$, $x^2$, $\\sqrt{3}$).`;

const SCHEMA = {
  type: "object",
  properties: {
    agree: { type: "boolean" },
    explanation: { type: "string" },
    explanation_ru: { type: "string" },
  },
  required: ["agree", "explanation", "explanation_ru"],
  additionalProperties: false,
} as const;

type Q = Awaited<ReturnType<typeof loadQuestions>>[number];

async function loadQuestions(subject?: string, limit?: number) {
  return db.question.findMany({
    where: { status: "APPROVED", explanationStatus: "NONE", ...(subject ? { topic: { subjectId: subject } } : {}) },
    include: { topic: { include: { subject: true } } },
    orderBy: { createdAt: "asc" },
    ...(limit ? { take: limit } : {}),
  });
}

function answerText(q: Q) {
  const a = parseJSON<unknown>(q.answer, null);
  if (q.type === "SINGLE") return `${L[Number(a)]}`;
  if (q.type === "MATCHING" && Array.isArray(a)) return a.map((r, i) => `${L[i]}–${Number(r) + 1}`).join(", ");
  return String(a);
}

function langInstruction(q: Q) {
  if (q.lang === "en")
    return `The question is from the English-language exam. Write "explanation" in ${LANG_NAME.tg} and the same explanation in ${LANG_NAME.ru} in "explanation_ru". You may quote English words.`;
  return `Write "explanation" in ${LANG_NAME[q.lang] ?? q.lang}. Leave "explanation_ru" empty.`;
}

function content(q: Q): Anthropic.Messages.ContentBlockParam[] {
  const blocks: Anthropic.Messages.ContentBlockParam[] = [];
  const head = `Subject: ${q.topic.subject.nameRu}. Topic: ${q.topic.nameRu}. Format: ${
    q.type === "SINGLE" ? "one correct option out of A–D" : q.type === "MATCHING" ? "matching: items A–D to items 1–5" : "open answer, a positive integer"
  }.`;
  if (q.imageMode === "FULL" && q.imageUrl) {
    const file = path.join("public", q.imageUrl.replace(/^\//, ""));
    blocks.push({ type: "image", source: { type: "base64", media_type: "image/png", data: fs.readFileSync(file).toString("base64") } });
    blocks.push({ type: "text", text: `${head}\nThe whole question with its options is in the image.\nOfficial answer: ${answerText(q)}\n${langInstruction(q)}` });
  } else {
    const opts = parseJSON<unknown>(q.options, []);
    const optText =
      q.type === "SINGLE" && Array.isArray(opts) ? (opts as string[]).map((o, i) => `${L[i]}) ${o}`).join("\n")
      : q.type === "MATCHING" ? JSON.stringify(opts) : "";
    blocks.push({ type: "text", text: `${head}\n\nQuestion:\n${q.stem}\n${optText}\n\nOfficial answer: ${answerText(q)}\n${langInstruction(q)}` });
  }
  return blocks;
}

function request(q: Q) {
  return {
    custom_id: q.id,
    params: {
      model: MODEL,
      max_tokens: 8000,
      system: SYSTEM,
      output_config: { effort: HEAVY.has(q.topic.subjectId) ? "medium" : "low", format: { type: "json_schema", schema: SCHEMA } },
      messages: [{ role: "user", content: content(q) }],
    },
  } as unknown as Anthropic.Messages.Batches.BatchCreateParams.Request;
}

type State = { batches: { id: string; count: number; createdAt: string; collected?: boolean }[] };
const readState = (): State => (fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : { batches: [] });
const writeState = (s: State) => fs.writeFileSync(STATE, JSON.stringify(s, null, 1));

async function plan() {
  const qs = await loadQuestions();
  const by = new Map<string, number>();
  for (const q of qs) by.set(q.topic.subjectId, (by.get(q.topic.subjectId) ?? 0) + 1);
  // Грубая оценка (Opus 5.5: $4 / $20 за 1M токенов, пакеты −50%)
  let inTok = 0, outTok = 0;
  for (const q of qs) {
    inTok += 450 + (q.imageMode === "FULL" ? 450 : Math.ceil(q.stem.length / 2.5) + 80);
    outTok += (HEAVY.has(q.topic.subjectId) ? 900 : 400) + (q.lang === "en" ? 200 : 0);
  }
  const usd = (inTok / 1e6) * 4 * 0.5 + (outTok / 1e6) * 20 * 0.5;
  console.log(`Задач без объяснения: ${qs.length}`);
  console.log(Object.fromEntries(by));
  console.log(`Модель: ${MODEL}. Оценка: ~${(inTok / 1e6).toFixed(1)}M входных и ~${(outTok / 1e6).toFixed(1)}M выходных токенов ≈ $${usd.toFixed(0)} (пакетная цена).`);
  console.log("Точная цена зависит от длины рассуждений модели; оценка приблизительная.");
}

/** Проверка без отправки: все запросы собираются, размер пакетов в пределах лимита. */
async function dry() {
  const qs = await loadQuestions();
  let max = 0;
  for (let i = 0; i < qs.length; i += BATCH_SIZE) {
    const size = Buffer.byteLength(JSON.stringify({ requests: qs.slice(i, i + BATCH_SIZE).map(request) }));
    max = Math.max(max, size);
  }
  console.log(`Запросов: ${qs.length}, пакетов: ${Math.ceil(qs.length / BATCH_SIZE)}, самый большой пакет: ${(max / 1e6).toFixed(1)} МБ (лимит 256)`);
  const sample = qs.find((q) => q.imageMode === "FULL") ?? qs[0];
  const r = request(sample) as unknown as { params: { messages: { content: { type: string; text?: string }[] }[] } };
  console.log("Пример текста запроса:\n" + r.params.messages[0].content.filter((c) => c.type === "text").map((c) => c.text).join("\n"));
}

async function submit(subject?: string, limit?: number) {
  const client = new Anthropic();
  const state = readState();
  const qs = await loadQuestions(subject, limit);
  // Не отправляем повторно задачи из пакетов, которые ещё не собраны
  const pending = new Set<string>();
  for (const b of state.batches.filter((x) => !x.collected)) {
    const ids = fs.existsSync(`${STATE}.${b.id}.ids`) ? fs.readFileSync(`${STATE}.${b.id}.ids`, "utf8").split("\n") : [];
    ids.forEach((i) => pending.add(i));
  }
  const todo = qs.filter((q) => !pending.has(q.id));
  console.log(`К отправке: ${todo.length}`);
  for (let i = 0; i < todo.length; i += BATCH_SIZE) {
    const chunk = todo.slice(i, i + BATCH_SIZE);
    const batch = await client.messages.batches.create({ requests: chunk.map(request) });
    fs.writeFileSync(`${STATE}.${batch.id}.ids`, chunk.map((q) => q.id).join("\n"));
    state.batches.push({ id: batch.id, count: chunk.length, createdAt: new Date().toISOString() });
    writeState(state);
    console.log(`Пакет ${batch.id}: ${chunk.length} задач`);
  }
}

async function status() {
  const client = new Anthropic();
  for (const b of readState().batches) {
    const r = await client.messages.batches.retrieve(b.id);
    console.log(`${b.id} ${r.processing_status} ok=${r.request_counts.succeeded} err=${r.request_counts.errored} в работе=${r.request_counts.processing}${b.collected ? " (собран)" : ""}`);
  }
}

async function collect() {
  const client = new Anthropic();
  const state = readState();
  for (const b of state.batches.filter((x) => !x.collected)) {
    const r = await client.messages.batches.retrieve(b.id);
    if (r.processing_status !== "ended") { console.log(`${b.id}: ещё в работе`); continue; }
    let auto = 0, draft = 0, failed = 0;
    for await (const res of await client.messages.batches.results(b.id)) {
      if (res.result.type !== "succeeded") { failed++; continue; }
      const msg = res.result.message;
      if (msg.stop_reason !== "end_turn") { failed++; continue; }
      const text = msg.content.find((c) => c.type === "text");
      const out = text && text.type === "text" ? parseJSON<{ agree: boolean; explanation: string; explanation_ru: string } | null>(text.text, null) : null;
      if (!out || !out.explanation.trim()) { failed++; continue; }
      await db.question.update({
        where: { id: res.custom_id },
        data: {
          explanation: out.explanation.trim(),
          explanationRu: out.explanation_ru?.trim() || null,
          explanationStatus: out.agree ? "AUTO" : "DRAFT",
          ...(out.agree ? {} : { reviewNote: "Модель не согласна с ответом из ключа — проверьте задачу и объяснение" }),
        },
      });
      if (out.agree) auto++; else draft++;
    }
    b.collected = true;
    writeState(state);
    console.log(`${b.id}: опубликовано ${auto}, на проверку ${draft}, ошибок ${failed} (их можно отправить снова: submit)`);
  }
}

const [cmd, ...args] = process.argv.slice(2);
const arg = (k: string) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const run = cmd === "plan" ? plan() : cmd === "submit" ? submit(arg("--subject"), arg("--limit") ? Number(arg("--limit")) : undefined)
  : cmd === "dry" ? dry() : cmd === "status" ? status() : cmd === "collect" ? collect() : Promise.resolve(console.log("plan | submit | status | collect"));
run.finally(() => db.$disconnect());
