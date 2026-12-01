import Link from "next/link";
import { db } from "@/lib/db";
import { AdminQuestionCard } from "@/components/AdminQuestionCard";
import { reviewAction } from "../../actions/admin";

export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ tab?: string; subject?: string }> }) {
  const { tab, subject } = await searchParams;
  const expl = tab === "expl";
  const where = {
    ...(expl ? { status: "APPROVED", explanationStatus: "DRAFT" } : { status: "PENDING" }),
    ...(subject ? { topic: { subjectId: subject } } : {}),
  };
  const [qs, total, subjects] = await Promise.all([
    db.question.findMany({ where, include: { topic: true }, orderBy: [{ source: "desc" }, { createdAt: "asc" }], take: 20 }),
    db.question.count({ where }),
    db.subject.findMany({ orderBy: { id: "asc" } }),
  ]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/admin/review" className={`btn ${!expl ? "border-primary" : ""}`}>Новые вопросы</Link>
        <Link href="/admin/review?tab=expl" className={`btn ${expl ? "border-primary" : ""}`}>Объяснения</Link>
        <span className="text-sm text-muted">В очереди: {total}</span>
        <form className="ml-auto flex gap-2">
          {expl && <input type="hidden" name="tab" value="expl" />}
          <select name="subject" defaultValue={subject ?? ""} className="input py-1.5">
            <option value="">Все предметы</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.nameRu}</option>)}
          </select>
          <button className="btn">OK</button>
        </form>
      </div>
      <p className="text-sm text-muted">
        Проверьте условие, правильный ответ и объяснение (решите задачу сами). Если нужно что-то исправить, нажмите «Редактировать».
        Ученики видят только одобренные вопросы и одобренные объяснения.
      </p>
      {qs.length === 0 && <p className="card">Очередь пуста 🎉</p>}
      {qs.map((q) => (
        <AdminQuestionCard key={q.id} q={q}>
          <form action={reviewAction} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="id" value={q.id} />
            <input name="note" placeholder="Комментарий (необязательно)" className="input max-w-sm flex-1 py-1.5" />
            {expl ? (
              <button name="decision" value="approve_expl" className="btn-primary">Одобрить объяснение</button>
            ) : (
              <>
                <button name="decision" value="approve" className="btn-primary">Одобрить</button>
                <button name="decision" value="reject" className="btn-danger">Отклонить</button>
              </>
            )}
          </form>
        </AdminQuestionCard>
      ))}
    </div>
  );
}
