import "server-only";
import fs from "node:fs";
import path from "node:path";
import type { Lang } from "./i18n";
import { parseCourse } from "./lessons";

// Теория по темам хранится файлами: data/theory/<предмет>/<код темы>.<tg|ru>.md
// (Markdown + формулы в $...$ / $$...$$). Правка файла видна сразу, без seed.
/** Предметы без раздела теории (таджикский язык — по решению заказчика). */
export const NO_THEORY_SUBJECTS = new Set(["tajik"]);

const ROOT = path.join(process.cwd(), "data", "theory");

const file = (subjectId: string, code: string, lang: Lang) => path.join(ROOT, subjectId, `${code}.${lang}.md`);

/** На каких языках есть теория по теме. */
export function theoryLangs(subjectId: string, code: string): Lang[] {
  if (NO_THEORY_SUBJECTS.has(subjectId)) return [];
  return (["tg", "ru"] as Lang[]).filter((l) => fs.existsSync(file(subjectId, code, l)));
}

/** Текст теории: сначала на запрошенном языке, иначе на другом. */
export function readTheory(subjectId: string, code: string, lang: Lang): { lang: Lang; text: string } | null {
  for (const l of [lang, lang === "ru" ? "tg" : "ru"] as Lang[]) {
    const f = file(subjectId, code, l);
    if (fs.existsSync(f)) return { lang: l, text: fs.readFileSync(f, "utf8") };
  }
  return null;
}

/** Теория темы, разобранная на уроки (тот же выбор языка, что и в readTheory). */
export function readCourse(subjectId: string, code: string, lang: Lang) {
  const doc = readTheory(subjectId, code, lang);
  return doc ? { lang: doc.lang, text: doc.text, course: parseCourse(doc.text) } : null;
}
