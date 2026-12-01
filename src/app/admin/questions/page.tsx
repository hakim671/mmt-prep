import Link from "next/link";
import { db } from "@/lib/db";

type SP = { subject?: string; topic?: string; status?: string; source?: string; lang?: string; q?: string; page?: string };

export default async function QuestionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const where = {
    ...(sp.topic ? { topicId: sp.topic } : sp.subject ? { topic: { subjectId: sp.subject } } : {}),
    ...(sp.status ? { status: sp.status } : {}),
    ...(sp.source ? { source: sp.source } : {}),
    ...(sp.lang ? { lang: sp.lang } : {}),
    ...(sp.q ? { stem: { contains: sp.q } } : {}),
  };
  const [qs, total, subjects, topics] = await Promise.all([
    db.question.findMany({ where, include: { topic: true }, orderBy: { createdAt: "desc" }, skip: (page - 1) * 50, take: 50 }),
    db.question.count({ where }),
    db.subject.findMany({ orderBy: { id: "asc" } }),
    sp.subject ? db.topic.findMany({ where: { subjectId: sp.subject }, orderBy: { order: "asc" } }) : Promise.resolve([]),
  ]);
  const qsParams = (p: number) => new URLSearchParams({ ...(sp as Record<string, string>), page: String(p) }).toString();
  return (
    <div className="space-y-4">
      <form className="card flex flex-wrap gap-2">
        <select name="subject" defaultValue={sp.subject ?? ""} className="input w-auto py-1.5">
          <option value="">Предмет</option>
          {subjects.map((s) => <option key={s.id} value={s.id}>{s.nameRu}</option>)}
        </select>
        {topics.length > 0 && (
          <select name="topic" defaultValue={sp.topic ?? ""} className="input w-auto py-1.5">
            <option value="">Тема</option>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.nameRu}</option>)}
          </select>
        )}
        <select name="status" defaultValue={sp.status ?? ""} className="input w-auto py-1.5">
          <option value="">Статус</option><option>PENDING</option><option>APPROVED</option><option>REJECTED</option>
        </select>
        <select name="source" defaultValue={sp.source ?? ""} className="input w-auto py-1.5">
          <option value="">Источник</option><option value="PAST">ММТ</option><option value="GENERATED">AI</option>
        </select>
        <select name="lang" defaultValue={sp.lang ?? ""} className="input w-auto py-1.5">
          <option value="">Язык</option><option>tg</option><option>ru</option><option>en</option>
        </select>
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Поиск в тексте" className="input w-48 py-1.5" />
        <button className="btn">Фильтр</button>
        <Link href="/admin/questions/new" className="btn-primary ml-auto">+ Новый вопрос</Link>
      </form>
      <div className="text-sm text-muted">Найдено: {total}</div>
      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead><tr><th>Условие</th><th>Тема</th><th>Тип</th><th>Сл.</th><th>Яз.</th><th>Источник</th><th>Статус</th></tr></thead>
          <tbody>
            {qs.map((q) => (
              <tr key={q.id}>
                <td className="max-w-md"><Link href={`/admin/questions/${q.id}`} className="text-primary">{q.stem.slice(0, 110)}{q.stem.length > 110 ? "…" : ""}</Link></td>
                <td className="text-xs">{q.topic.nameRu}</td>
                <td className="text-xs">{q.type}</td>
                <td>{q.difficulty}</td>
                <td>{q.lang}</td>
                <td className="text-xs">{q.source === "GENERATED" ? "AI" : "ММТ"}</td>
                <td className="text-xs">{q.status}{q.explanationStatus === "APPROVED" || q.explanationStatus === "AUTO" ? " ✓expl" : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex gap-2">
        {page > 1 && <Link className="btn" href={`?${qsParams(page - 1)}`}>←</Link>}
        {page * 50 < total && <Link className="btn" href={`?${qsParams(page + 1)}`}>→</Link>}
      </div>
    </div>
  );
}
