import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { topicAction } from "../../actions/admin";

export default async function TopicsPage() {
  await requireUser(["ADMIN"]);
  const subjects = await db.subject.findMany({
    include: { topics: { include: { prereqs: { include: { prereq: true } } }, orderBy: { order: "asc" } } },
    orderBy: { id: "asc" },
  });
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        «Вес» — сколько заданий по теме примерно в одном реальном субтесте. Чем больше вес и слабее ученик, тем раньше система даёт эту тему.
        «Базовые темы» должны быть освоены раньше (меняются в src/data/taxonomy.ts, после этого запустите seed).
      </p>
      {subjects.map((s) => (
        <section key={s.id} className="card overflow-x-auto">
          <h2 className="h2 mb-2">{s.nameRu} <span className="text-sm font-normal text-muted">({s.id})</span></h2>
          <table className="tbl">
            <thead><tr><th>Код</th><th>Название (тҷ / ру)</th><th>Вес</th><th>Базовые темы</th><th></th></tr></thead>
            <tbody>
              {s.topics.map((t) => (
                <tr key={t.id}>
                  <td className="font-mono text-xs">{t.code}</td>
                  <td colSpan={2}>
                    <form action={topicAction} className="flex flex-wrap gap-1">
                      <input type="hidden" name="id" value={t.id} />
                      <input name="nameTg" defaultValue={t.nameTg} className="input min-w-48 flex-1 py-1 text-xs" />
                      <input name="nameRu" defaultValue={t.nameRu} className="input min-w-48 flex-1 py-1 text-xs" />
                      <input name="blueprint" type="number" step="0.1" defaultValue={t.blueprint} className="input w-20 py-1 text-xs" />
                      <button className="btn py-1 text-xs">OK</button>
                    </form>
                  </td>
                  <td className="text-xs text-muted">{t.prereqs.map((p) => p.prereq.nameRu).join(", ") || "—"}</td>
                  <td />
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}
