// Теория в формате «уроков» (как в Duolingo). Файл data/theory/<предмет>/<код>.<язык>.md:
//
//   # Название темы                  ← не показывается (название берётся из таксономии)
//   Вступление темы                  ← до первого «##»: описание на странице пути
//   ## Название урока                ← каждый «##» — отдельный урок
//   Текст карточки…
//   ---                              ← новая карточка
//   :::quiz                          ← вопрос с выбором ответа (отдельная карточка)
//   Текст вопроса
//   - [ ] неверный вариант
//   - [x] верный вариант
//   ? Пояснение (показывается после ответа)
//   :::
//   :::input                         ← вопрос с вводом ответа
//   Текст вопроса
//   = 12                             ← допустимые ответы (можно несколько строк «=»)
//   ? Пояснение
//   :::
//   :::steps                         ← пошаговый разбор: условие, затем шаги через «---»
//   **Задача.** …
//   ---
//   Шаг 1 …
//   ---
//   **Ответ:** …
//   :::
//
// Модуль без "server-only": разбор и проверка ответа используются и на клиенте.

export type QuizCard = { kind: "quiz"; id: string; q: string; options: string[]; correct: number; why: string };
export type InputCard = { kind: "input"; id: string; q: string; answers: string[]; why: string };
export type Card =
  | { kind: "text"; md: string }
  | { kind: "steps"; md: string; steps: string[] }
  | QuizCard
  | InputCard;
export type Lesson = { title: string; cards: Card[] };
export type Course = { intro: string; lessons: Lesson[] };

const FENCE = /^:::(quiz|input|steps)\s*$/;

export function parseCourse(src: string): Course {
  const lines = src.replace(/\r\n?/g, "\n").replace(/^﻿/, "").split("\n");
  const intro: string[] = [];
  const lessons: { title: string; body: string[] }[] = [];
  for (const line of lines) {
    if (/^#\s/.test(line)) continue; // заголовок темы
    const h = /^##\s+(.*)$/.exec(line);
    if (h) { lessons.push({ title: h[1].trim(), body: [] }); continue; }
    (lessons.length ? lessons[lessons.length - 1].body : intro).push(line);
  }
  return {
    intro: intro.join("\n").trim(),
    lessons: lessons.map((l, li) => ({ title: l.title, cards: parseCards(l.body, li + 1) })),
  };
}

function parseCards(lines: string[], lessonNo: number): Card[] {
  const cards: Card[] = [];
  let buf: string[] = [];
  let qn = 0;
  const flush = () => {
    const md = buf.join("\n").trim();
    if (md) cards.push({ kind: "text", md });
    buf = [];
  };
  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    const f = FENCE.exec(t);
    if (f) {
      flush();
      const body: string[] = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ":::") body.push(lines[i++]);
      if (f[1] === "steps") cards.push(parseSteps(body));
      else cards.push(f[1] === "quiz" ? parseQuiz(body, `${lessonNo}.${++qn}`) : parseInput(body, `${lessonNo}.${++qn}`));
      continue;
    }
    if (/^-{3,}$/.test(t)) { flush(); continue; }
    buf.push(lines[i]);
  }
  flush();
  return cards;
}

const OPTION = /^\s*-\s*\[( |x|X)\]\s+(.*)$/;

/** Пояснение: строки после «?» (первая начинается с «? »). */
function splitWhy(body: string[]) {
  const k = body.findIndex((l) => /^\?\s/.test(l.trim()) || l.trim() === "?");
  if (k < 0) return { head: body, why: "" };
  const why = [body[k].trim().replace(/^\?\s?/, ""), ...body.slice(k + 1)].join("\n").trim();
  return { head: body.slice(0, k), why };
}

function parseQuiz(body: string[], id: string): QuizCard {
  const { head, why } = splitWhy(body);
  const q: string[] = [];
  const options: string[] = [];
  let correct = -1;
  for (const l of head) {
    const m = OPTION.exec(l);
    if (m) {
      if (m[1].toLowerCase() === "x") correct = options.length;
      options.push(m[2].trim());
    } else if (!options.length) q.push(l);
  }
  return { kind: "quiz", id, q: q.join("\n").trim(), options, correct, why };
}

function parseInput(body: string[], id: string): InputCard {
  const { head, why } = splitWhy(body);
  const q: string[] = [];
  const answers: string[] = [];
  for (const l of head) {
    const m = /^\s*=\s*(.+)$/.exec(l);
    if (m) answers.push(m[1].trim());
    else if (!answers.length) q.push(l);
  }
  return { kind: "input", id, q: q.join("\n").trim(), answers, why };
}

function parseSteps(body: string[]): Card {
  const parts: string[][] = [[]];
  for (const l of body) {
    if (/^-{3,}$/.test(l.trim())) parts.push([]);
    else parts[parts.length - 1].push(l);
  }
  const [md, ...steps] = parts.map((p) => p.join("\n").trim());
  return { kind: "steps", md, steps: steps.filter(Boolean) };
}

/** Все вопросы курса (для итогового испытания). */
export const courseQuestions = (c: Course) =>
  c.lessons.flatMap((l) => l.cards.filter((x): x is QuizCard | InputCard => x.kind === "quiz" || x.kind === "input"));

// ---------- проверка введённого ответа ----------

const norm = (s: string) =>
  s.toLowerCase()
    .replace(/\$/g, "")
    .replace(/[−–—]/g, "-")
    .replace(/,/g, ".")
    .replace(/\s+/g, "")
    .replace(/°$/, "");

function num(s: string): number | null {
  const x = norm(s);
  if (/^-?\d+(\.\d+)?$/.test(x)) return Number(x);
  const fr = /^(-?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(x);
  if (fr && Number(fr[2]) !== 0) return Number(fr[1]) / Number(fr[2]);
  return null;
}

/** Совпадает ли ответ ученика с одним из допустимых (числа сравниваются по значению: 0,5 = 1/2 = .5). */
export function checkInput(value: string, answers: string[]): boolean {
  const v = norm(value);
  if (!v) return false;
  const vn = num(value);
  return answers.some((a) => {
    if (norm(a) === v) return true;
    const an = num(a);
    return an !== null && vn !== null && Math.abs(an - vn) <= 1e-9 * Math.max(1, Math.abs(an));
  });
}

// ---------- очки опыта ----------

export const XP = { lesson: 10, perfectBonus: 5, final: 20, finalPerfectBonus: 10 } as const;
export const xpFor = (isFinal: boolean, mistakes: number) =>
  isFinal ? XP.final + (mistakes === 0 ? XP.finalPerfectBonus : 0) : XP.lesson + (mistakes === 0 ? XP.perfectBonus : 0);
/** Сколько вопросов в итоговом испытании. */
export const FINAL_SIZE = 12;
