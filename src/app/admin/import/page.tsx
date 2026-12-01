import { importAction } from "../../actions/admin";
import { SubmitButton } from "@/components/SubmitButton";

const EXAMPLE = `{
  "questions": [
    { "topic": "math.numbers", "type": "SINGLE", "lang": "tg",
      "stem": "Адади 48-ро чор маротиба зиёд карданд. Ин адад чанд воҳид зиёд шуд?",
      "options": ["192", "96", "240", "144"], "answer": 3,
      "source": "PAST", "sourceRef": "ntc.tj намуна 2026, математика #1", "status": "APPROVED" },
    { "topic": "math.trig", "type": "OPEN", "lang": "ru", "stem": "Найдите $\\\\sin 750^\\\\circ \\\\cdot 10$.", "answer": "5" },
    { "topic": "math.functions", "type": "MATCHING", "lang": "tg", "stem": "Мувофиқатро муайян кунед:",
      "options": { "left": ["...", "...", "...", "..."], "right": ["...", "...", "...", "...", "..."] }, "answer": [2, 0, 4, 1] }
  ]
}`;

export default async function ImportPage({ searchParams }: { searchParams: Promise<{ created?: string; skipped?: string; errors?: string; e?: string }> }) {
  const sp = await searchParams;
  return (
    <div className="space-y-4">
      {sp.created && <p className="card border-ok/40 text-ok">Создано: {sp.created}, дубликатов пропущено: {sp.skipped}, ошибок: {sp.errors}</p>}
      {sp.e && <p className="card border-bad/40 text-bad">{sp.e}</p>}
      <form action={importAction} className="card space-y-3">
        <h2 className="h2">Импорт задач (JSON)</h2>
        <p className="text-sm text-muted">
          Файл из <code>scripts/parse_ntc.py</code> (официальные сборники ntc.tj) или подготовленный вручную.
          Коды тем есть на странице «Темы». Дубликаты (тот же текст в той же теме) пропускаются.
        </p>
        <input type="file" name="file" accept=".json,application/json" className="block text-sm" />
        <textarea name="json" rows={14} className="input font-mono text-xs" placeholder={EXAMPLE} />
        <SubmitButton className="btn-primary" pending="Импорт…">Импортировать</SubmitButton>
      </form>
    </div>
  );
}
