import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { AdminQuestionCard } from "@/components/AdminQuestionCard";
import { deleteQuestionAction, explainAction, saveQuestionAction } from "../../../actions/admin";

export default async function EditQuestion({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ e?: string; saved?: string }> }) {
  const u = await requireUser(["ADMIN"]);
  const { id } = await params;
  const { e, saved } = await searchParams;
  const isNew = id === "new";
  const q = isNew ? null : await db.question.findUnique({ where: { id }, include: { topic: true } });
  if (!isNew && !q) notFound();
  const topics = await db.topic.findMany({ include: { subject: true }, orderBy: [{ subjectId: "asc" }, { order: "asc" }] });
  const pretty = (s?: string) => { try { return JSON.stringify(JSON.parse(s ?? ""), null, 1); } catch { return s ?? ""; } };

  return (
    <div className="space-y-4">
      {e && <p className="card border-bad/40 text-bad">{e === "json" ? "Ошибка в JSON вариантов или ответа" : e}</p>}
      {saved && <p className="card border-ok/40 text-ok">Сохранено</p>}
      {q && <AdminQuestionCard q={q} />}
      <form action={saveQuestionAction} className="card grid gap-3 sm:grid-cols-2">
        <input type="hidden" name="id" value={q?.id ?? ""} />
        <div className="sm:col-span-2">
          <label className="label">Тема</label>
          <select name="topicId" defaultValue={q?.topicId} className="input" required>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.subject.nameRu} — {t.nameRu}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Тип</label>
          <select name="type" defaultValue={q?.type ?? "SINGLE"} className="input"><option>SINGLE</option><option>MATCHING</option><option>OPEN</option></select>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div><label className="label">Язык</label><select name="lang" defaultValue={q?.lang ?? "tg"} className="input"><option>tg</option><option>ru</option><option>en</option></select></div>
          <div><label className="label">Сложность</label><select name="difficulty" defaultValue={q?.difficulty ?? 2} className="input"><option>1</option><option>2</option><option>3</option></select></div>
          <div><label className="label">Норма, сек</label><input name="targetSeconds" type="number" defaultValue={q?.targetSeconds ?? 90} className="input" /></div>
        </div>
        <div className="sm:col-span-2">
          <label className="label">Условие (формулы в $...$)</label>
          <textarea name="stem" defaultValue={q?.stem} rows={5} className="input font-mono text-sm" required />
        </div>
        <div>
          <label className="label">Варианты (JSON). SINGLE: [&quot;a&quot;,&quot;b&quot;,&quot;c&quot;,&quot;d&quot;]; MATCHING: {"{"}&quot;left&quot;:[4],&quot;right&quot;:[5]{"}"}; OPEN: []</label>
          <textarea name="options" defaultValue={pretty(q?.options ?? "[]")} rows={8} className="input font-mono text-sm" />
        </div>
        <div>
          <label className="label">Ответ (JSON). SINGLE: 0–3 (A–D); MATCHING: [0–4 ×4]; OPEN: &quot;25&quot;</label>
          <textarea name="answer" defaultValue={q?.answer ?? "0"} rows={2} className="input font-mono text-sm" required />
          <label className="label mt-3">Картинка (URL)</label>
          <input name="imageUrl" defaultValue={q?.imageUrl ?? ""} className="input" />
          <label className="label mt-3">Режим картинки</label>
          <select name="imageMode" defaultValue={q?.imageMode ?? "NONE"} className="input">
            <option value="NONE">Картинка дополняет текст</option>
            <option value="FULL">Вся задача на картинке (ученик видит только её)</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="label">Объяснение (показывается при неправильном ответе)</label>
          <textarea name="explanation" defaultValue={q?.explanation} rows={6} className="input text-sm" />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:col-span-2 sm:grid-cols-4">
          <div><label className="label">Статус вопроса</label><select name="status" defaultValue={q?.status ?? "PENDING"} className="input"><option>PENDING</option><option>APPROVED</option><option>REJECTED</option></select></div>
          <div><label className="label">Статус объяснения</label><select name="explanationStatus" defaultValue={q?.explanationStatus ?? "NONE"} className="input"><option>NONE</option><option>DRAFT</option><option>AUTO</option><option>APPROVED</option></select></div>
          <div><label className="label">Источник</label><select name="source" defaultValue={q?.source ?? "PAST"} className="input"><option value="PAST">ММТ (прошлые годы)</option><option value="GENERATED">AI</option></select></div>
          <div><label className="label">Ссылка на источник</label><input name="sourceRef" defaultValue={q?.sourceRef ?? ""} className="input" /></div>
        </div>
        <div className="flex gap-2 sm:col-span-2"><button className="btn-primary">Сохранить</button></div>
      </form>
      {q && (
        <div className="flex flex-wrap gap-2">
          <form action={explainAction}><input type="hidden" name="id" value={q.id} /><button className="btn">✨ Сгенерировать объяснение (AI, черновик)</button></form>
          {u.role === "ADMIN" && <form action={deleteQuestionAction}><input type="hidden" name="id" value={q.id} /><button className="btn-danger">Удалить</button></form>}
        </div>
      )}
    </div>
  );
}
