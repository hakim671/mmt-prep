import fs from "node:fs";
import katex from "katex";
const files = fs.readdirSync("data/generated").filter((f) => f.endsWith(".json"));
let n = 0; const problems: string[] = [];
const mathParts = (s: string) => (s.match(/\$\$[\s\S]+?\$\$|\$[^$\n]+?\$/g) ?? []).map((p) => p.replace(/^\$\$?|\$\$?$/g, ""));
const nums = (s: string) => (s.match(/\d+(?:[.,]\d+)?/g) ?? []).join(" ");
for (const f of files) {
  const items = JSON.parse(fs.readFileSync("data/generated/" + f, "utf8"));
  for (const [i, it] of items.entries()) {
    const langs = ["tg", "ru", "en"].filter((l) => it[l]);
    for (const l of langs) {
      n++;
      const v = it[l];
      const texts = [v.q, v.e, v.e_ru ?? "", ...(v.o ?? [])];
      for (const t of texts) for (const m of mathParts(t)) {
        try { katex.renderToString(m, { throwOnError: true }); } catch (e) { problems.push(`${f}#${i} ${l} KaTeX: ${m} — ${(e as Error).message.slice(0, 60)}`); }
        }
      if ((it.type ?? "SINGLE") === "SINGLE") {
        if (new Set(v.o).size !== 4) problems.push(`${f}#${i} ${l} повтор вариантов`);
      }
      if (!v.e || v.e.length < 10) problems.push(`${f}#${i} ${l} нет объяснения`);
    }
    if (it.tg && it.ru && it.tg.o && it.ru.o) {
      it.tg.o.forEach((o: string, k: number) => { if (nums(o) !== nums(it.ru.o[k])) problems.push(`${f}#${i} числа в варианте ${k} отличаются: «${o}» / «${it.ru.o[k]}»`); });
    }
  }
}
console.log(`Проверено записей: ${n}`);
console.log(problems.length ? problems.join("\n") : "Проблем не найдено");
