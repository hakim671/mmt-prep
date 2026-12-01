// Проверка теории: рендерит каждый data/theory/**/*.md и ищет ошибки KaTeX и незакрытые $.
//   npx tsx scripts/theory_check.tsx
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "../src/components/Markdown";
import { SUBJECTS } from "../src/data/taxonomy";
import { parseCourse } from "../src/lib/lessons";

const root = path.join("data", "theory");
let bad = 0, files = 0, words = 0;
for (const s of SUBJECTS) {
  if (s.id === "tajik") continue;
  for (const t of s.topics) for (const l of ["tg", "ru"]) {
    const f = path.join(root, s.id, `${t.code}.${l}.md`);
    if (!fs.existsSync(f)) continue;
    files++;
    const src = fs.readFileSync(f, "utf8");
    words += src.split(/\s+/).length;
    const html = renderToStaticMarkup(<Markdown text={src} />);
    // Структура уроков: ≥ 3 урока, у вопроса ≥ 2 вариантов и ровно один верный, у ввода есть ответ, у разбора есть шаги
    const course = parseCourse(src);
    const issues: string[] = [];
    if (course.lessons.length < 3) issues.push(`уроков: ${course.lessons.length}`);
    for (const [li, les] of course.lessons.entries()) {
      if (!les.cards.some((c) => c.kind === "quiz" || c.kind === "input")) issues.push(`урок ${li + 1}: нет вопросов`);
      for (const c of les.cards) {
        if (c.kind === "quiz" && (c.options.length < 2 || c.correct < 0 || c.options.filter((o) => o).length !== c.options.length)) issues.push(`урок ${li + 1}: вопрос «${c.q.slice(0, 40)}» — варианты/верный`);
        if (c.kind === "quiz" && c.q === "") issues.push(`урок ${li + 1}: пустой вопрос`);
        if (c.kind === "input" && !c.answers.length) issues.push(`урок ${li + 1}: нет ответа в «${c.q.slice(0, 40)}»`);
        if (c.kind === "steps" && !c.steps.length) issues.push(`урок ${li + 1}: разбор без шагов`);
      }
    }
    const pair = path.join(root, s.id, `${t.code}.${l === "tg" ? "ru" : "tg"}.md`);
    if (l === "tg" && fs.existsSync(pair)) {
      const other = parseCourse(fs.readFileSync(pair, "utf8"));
      if (other.lessons.length !== course.lessons.length) issues.push(`уроков tg ${course.lessons.length} ≠ ru ${other.lessons.length}`);
    }
    if (issues.length) { bad++; console.log(`✗ ${f} уроки:`, issues.slice(0, 5)); }
    const errs = [...html.matchAll(/katex-error"[^>]*title="([^"]+)"/g)].map((m) => m[1]);
    const stray = html.replace(/<span class="katex[\s\S]*?<\/annotation>/g, "").match(/\$/g);
    const plain = src.replace(/\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g, " ");
    const mixed = plain.match(/[а-яёӣӯқғҳҷ][a-z]|[a-z][а-яёӣӯқғҳҷ]/giu);
    if (mixed) { bad++; console.log(`✗ ${f} смешанная латиница/кириллица:`, mixed.slice(0, 5)); }
    if (errs.length || stray) { bad++; console.log(`✗ ${f}`, errs.slice(0, 3), stray ? `лишних $: ${stray.length}` : ""); }
  }
}
const total = SUBJECTS.filter((s) => s.id !== "tajik").reduce((n, s) => n + s.topics.length, 0);
console.log(`файлов: ${files} (тем ${total}, нужно ~${total * 2}), слов: ${words}, с ошибками: ${bad}`);
