import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod/v4";
import fs from "node:fs";
import path from "node:path";
import { db } from "./db";
import { parseJSON } from "./grading";

// Черновики объяснений к задачам через Claude API.
// Объяснение получает статус DRAFT и попадает к админу на проверку.

const MODEL = "claude-opus-5-5";
const client = () => new Anthropic(); // ключ берётся из ANTHROPIC_API_KEY

const LANG_NAME: Record<string, string> = { tg: "Tajik (Cyrillic)", ru: "Russian", en: "English" };

const GenQuestion = z.object({
  difficulty: z.number().describe("1 easy, 2 medium, 3 hard"),
  stem: z.string().describe("Question text. Math in LaTeX between $...$"),
  options: z.array(z.string()).describe("SINGLE: exactly 4 options (A-D). Otherwise empty"),
  correctOption: z.number().describe("SINGLE: index 0-3 of the correct option. Otherwise -1"),
  left: z.array(z.string()).describe("MATCHING: exactly 4 left items (A-D). Otherwise empty"),
  right: z.array(z.string()).describe("MATCHING: exactly 5 right items (1-5). Otherwise empty"),
  matching: z.array(z.number()).describe("MATCHING: 4 indexes 0-4 into right for A-D. Otherwise empty"),
  openAnswer: z.string().describe("OPEN: the answer, a positive integer. Otherwise empty"),
  explanation: z.string().describe("Step-by-step explanation for a weak student"),
});
const GenBatch = z.object({ questions: z.array(GenQuestion) });

const EXPLAIN_STYLE = `The explanation must be understandable to anyone, even a weak student, and SHORT:
- at most 4 short lines, about 60 words in total;
- line 1: the rule, fact or idea needed, in plain everyday words;
- then the shortest way to the answer: the key steps with the actual numbers, or the key fact;
- for multiple choice, if it helps, one short line on why the most tempting wrong option is wrong.
No greetings, do not restate the question, no headings, no bold. Math in LaTeX between $...$.`;

type QLike = { type: string; stem: string; options: string; answer: string; imageUrl: string | null; imageMode: string };
type Block = Anthropic.Beta.Messages.BetaContentBlockParam;

/** Вопрос как блоки для Claude: задачи-картинки отправляются изображением (формулы там точные). */
function questionBlocks(q: QLike): Block[] {
  const ans = parseJSON<unknown>(q.answer, null);
  if (q.imageMode === "FULL" && q.imageUrl) {
    const file = path.join(process.cwd(), "public", q.imageUrl.replace(/^\//, ""));
    if (fs.existsSync(file)) {
      return [
        { type: "image", source: { type: "base64", media_type: "image/png", data: fs.readFileSync(file).toString("base64") } },
        { type: "text", text: JSON.stringify({ type: q.type, note: "the whole question with its options is in the image above", answer: ans }) },
      ];
    }
  }
  return [{ type: "text", text: JSON.stringify({ type: q.type, stem: q.stem, options: parseJSON<unknown>(q.options, []), answer: ans }) }];
}

async function callClaude(system: string, user: Block[]) {
  const res = await client().beta.messages.parse({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: betaZodOutputFormat(GenBatch) },
    system,
    messages: [{ role: "user", content: user }],
  });
  if (res.stop_reason === "refusal") throw new Error("Модель отказалась отвечать на этот запрос");
  if (res.stop_reason === "max_tokens") throw new Error("Ответ модели обрезан, уменьшите количество задач");
  if (!res.parsed_output) throw new Error("Модель вернула ответ не в том формате");
  return res.parsed_output;
}

/** Черновик объяснения к существующему вопросу (обычно — к задаче прошлых лет). */
export async function generateExplanation(questionId: string) {
  const q = await db.question.findUniqueOrThrow({ where: { id: questionId }, include: { topic: { include: { subject: true } } } });
  const lang = q.lang === "en" ? "ru" : q.lang; // для английского объясняем по-русски
  const system = `You are a patient tutor preparing students for the Tajikistan ММТ entrance exam.
Subject: ${q.topic.subject.nameRu}. Topic: ${q.topic.nameRu}.
Write in ${LANG_NAME[lang]}. ${EXPLAIN_STYLE}
Return exactly one item in "questions": copy the stem, options and answer unchanged, and put your explanation in "explanation".
If you find that the marked answer is wrong, start the explanation with "⚠" and say so.`;
  const out = await callClaude(system, questionBlocks(q));
  const expl = out.questions[0]?.explanation?.trim();
  if (!expl) throw new Error("Пустое объяснение");
  await db.question.update({ where: { id: q.id }, data: { explanation: expl, explanationStatus: "DRAFT" } });
  return expl;
}
