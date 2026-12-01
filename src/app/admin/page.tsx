import Link from "next/link";
import { db } from "@/lib/db";
import { calibrateAction } from "../actions/admin";

const TARGET_PER_TOPIC = 60; // ориентир: столько одобренных задач на тему нужно для комфортной практики

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ calibrated?: string }> }) {
  const { calibrated } = await searchParams;
  const [students, paid, pendingPay, pendingQ, draftExpl, subjects, counts] = await Promise.all([
    db.user.count({ where: { role: "STUDENT" } }),
    db.studentProfile.count({ where: { paidAt: { not: null } } }),
    db.payment.count({ where: { status: "PENDING" } }),
    db.question.count({ where: { status: "PENDING" } }),
    db.question.count({ where: { status: "APPROVED", explanationStatus: "DRAFT" } }),
    db.subject.findMany({ include: { topics: { orderBy: { order: "asc" } } }, orderBy: { id: "asc" } }),
    db.question.groupBy({ by: ["topicId", "source", "lang"], where: { status: "APPROVED" }, _count: { _all: true } }),
  ]);
  const byTopic = new Map<string, { past: number; gen: number; langs: Set<string> }>();
  for (const c of counts) {
    const e = byTopic.get(c.topicId) ?? { past: 0, gen: 0, langs: new Set() };
    if (c.source === "PAST") e.past += c._count._all; else e.gen += c._count._all;
    e.langs.add(c.lang);
    byTopic.set(c.topicId, e);
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-5">
        <Stat label="Учеников" value={students} />
        <Stat label="Оплатили" value={paid} />
        <Stat label="Платежи ждут" value={pendingPay} href="/admin/payments" />
        <Stat label="Вопросы на проверке" value={pendingQ} href="/admin/review" />
        <Stat label="Объяснения на проверке" value={draftExpl} href="/admin/review?tab=expl" />
      </div>
      {calibrated && <p className="card">Сложность пересчитана у {calibrated} вопросов.</p>}
      <form action={calibrateAction}><button className="btn">Пересчитать сложность по статистике ответов</button></form>

      <section className="card">
        <h2 className="h2 mb-1">Покрытие банка задач</h2>
        <p className="mb-3 text-sm text-muted">Одобренные задачи по темам. Цель — {TARGET_PER_TOPIC}+ на тему (75% прошлых лет / 25% сгенерированных). Темы, где меньше 15 задач на языке ученика, система ученикам не назначает (красная полоса).</p>
        {subjects.map((s) => (
          <details key={s.id} className="border-b border-line py-2">
            <summary className="cursor-pointer font-medium">
              {s.nameRu} — {s.topics.reduce((a, t) => a + (byTopic.get(t.id)?.past ?? 0) + (byTopic.get(t.id)?.gen ?? 0), 0)} задач
            </summary>
            <table className="tbl mt-2">
              <thead><tr><th>Тема</th><th>Прошлые</th><th>Сгенер.</th><th>Языки</th><th></th></tr></thead>
              <tbody>
                {s.topics.map((t) => {
                  const e = byTopic.get(t.id);
                  const total = (e?.past ?? 0) + (e?.gen ?? 0);
                  return (
                    <tr key={t.id}>
                      <td>{t.nameRu}</td>
                      <td>{e?.past ?? 0}</td>
                      <td>{e?.gen ?? 0}</td>
                      <td>{e ? [...e.langs].join(", ") : "—"}</td>
                      <td>
                        <div className="h-2 w-24 rounded-full bg-bg">
                          <div className={`h-2 rounded-full ${total >= TARGET_PER_TOPIC ? "bg-ok" : total >= 20 ? "bg-warn" : "bg-bad"}`} style={{ width: `${Math.min(100, (total / TARGET_PER_TOPIC) * 100)}%` }} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </details>
        ))}
      </section>
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href?: string }) {
  const body = (<><div className="text-xs text-muted">{label}</div><div className="text-2xl font-bold">{value}</div></>);
  return href ? <Link href={href} className="card hover:border-primary">{body}</Link> : <div className="card">{body}</div>;
}
