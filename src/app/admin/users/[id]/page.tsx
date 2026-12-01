import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { DICTS } from "@/lib/i18n";
import { ProgressView } from "@/components/ProgressView";
import { scheduleTestAction } from "../../../actions/admin";

const fmt = (d: Date) => d.toLocaleString("ru-RU", { timeZone: "Asia/Dushanbe", dateStyle: "long", timeStyle: "short" });
const isPast = (d: Date) => d.getTime() <= Date.now();
const dateInput = (d: Date) => new Date(d.getTime() + 5 * 3600_000).toISOString().slice(0, 10); // YYYY-MM-DD по Душанбе

export default async function UserProgress({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ scheduled?: string; e?: string }>;
}) {
  await requireUser(["ADMIN"]);
  const { id } = await params;
  const { scheduled, e } = await searchParams;
  const u = await db.user.findUnique({ where: { id }, include: { student: true } });
  if (!u?.student?.clusterId) notFound();
  const p = u.student;
  const due = p.nextCheckinDue;
  const overdue = !!due && isPast(due);

  return (
    <div className="space-y-4">
      <h1 className="h1">{u.name} <span className="text-base font-normal text-muted">+{u.phone}</span></h1>

      <section className="card space-y-3">
        <h2 className="h2">Пробный тест</h2>
        {scheduled && <p className="text-sm text-ok">Дата сохранена.</p>}
        {e === "date" && <p className="text-sm text-bad">Укажите дату.</p>}
        {!p.diagnosticDoneAt ? (
          <p className="text-sm text-muted">Ученик ещё не прошёл первый пробный тест — он откроется ему автоматически после оплаты.</p>
        ) : (
          <>
            <p className="text-sm">
              Следующий пробный тест: <b>{due ? fmt(due) : "—"}</b>
              {overdue && <span className="ml-2 badge border-warn/40 text-warn">открыт сейчас — практика закрыта до прохождения</span>}
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <form action={scheduleTestAction}>
                <input type="hidden" name="id" value={u.id} />
                <input type="hidden" name="mode" value="now" />
                <button className="btn-primary" disabled={overdue}>Назначить сейчас</button>
              </form>
              <form action={scheduleTestAction} className="flex items-end gap-2">
                <input type="hidden" name="id" value={u.id} />
                <input type="hidden" name="mode" value="date" />
                <div>
                  <label className="label" htmlFor="date">Перенести на дату</label>
                  <input id="date" name="date" type="date" required defaultValue={due ? dateInput(due) : undefined} className="input py-1.5" />
                </div>
                <button className="btn">Перенести</button>
              </form>
            </div>
            <p className="text-xs text-muted">
              «Назначить сейчас» — при следующем заходе ученика практика закроется и откроется пробный тест.
              При переносе тест откроется в 00:00 выбранного дня (время Душанбе). После прохождения следующий назначается автоматически через 14 дней.
            </p>
          </>
        )}
      </section>

      <ProgressView userId={u.id} t={DICTS.ru} lang="ru" />
    </div>
  );
}
