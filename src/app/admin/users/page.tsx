import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { deleteUserAction, grantAccessAction, setRoleAction } from "../../actions/admin";

const isPast = (d: Date) => d.getTime() <= Date.now();

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; deleted?: string; e?: string }> }) {
  const me = await requireUser(["ADMIN"]);
  const { q, deleted, e } = await searchParams;
  const users = await db.user.findMany({
    where: q ? { OR: [{ name: { contains: q } }, { phone: { contains: q } }] } : {},
    include: { student: true, _count: { select: { attempts: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return (
    <div className="space-y-3">
      {deleted && <p className="card border-ok/40 text-ok">Пользователь «{deleted}» удалён вместе с его ответами, экзаменами, прогрессом и платежами.</p>}
      {e === "confirm" && <p className="card border-bad/40 text-bad">Поставьте галочку подтверждения, чтобы удалить.</p>}
      {e === "self" && <p className="card border-bad/40 text-bad">Нельзя удалить собственный аккаунт.</p>}
      <form className="flex gap-2"><input name="q" defaultValue={q} placeholder="Имя или телефон" className="input max-w-xs" /><button className="btn">Найти</button></form>
      <div className="card overflow-x-auto p-0">
        <table className="tbl">
          <thead><tr><th>Имя</th><th>Телефон</th><th>Роль</th><th>Кластер</th><th>Оплата</th><th>След. пробный тест</th><th>Решено</th><th></th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>{u.name}</td>
                <td>+{u.phone}</td>
                <td>
                  <form action={setRoleAction} className="flex gap-1">
                    <input type="hidden" name="id" value={u.id} />
                    <select name="role" defaultValue={u.role} className="input w-auto py-1 text-xs">
                      <option>STUDENT</option><option>ADMIN</option>
                    </select>
                    <button className="btn py-1 text-xs">OK</button>
                  </form>
                </td>
                <td>{u.student?.clusterId ?? "—"}</td>
                <td>
                  {u.student?.paidAt ? "✓" : u.student ? (
                    <form action={grantAccessAction}><input type="hidden" name="id" value={u.id} /><button className="btn py-1 text-xs">Открыть доступ</button></form>
                  ) : "—"}
                </td>
                <td className="text-xs">
                  {u.student?.nextCheckinDue
                    ? <Link href={`/admin/users/${u.id}`} className={isPast(u.student.nextCheckinDue) ? "text-warn" : "text-primary"}>
                        {u.student.nextCheckinDue.toLocaleDateString("ru-RU", { timeZone: "Asia/Dushanbe" })}
                      </Link>
                    : "—"}
                </td>
                <td>{u._count.attempts}</td>
                <td className="space-y-1">
                  {u.student && <Link href={`/admin/users/${u.id}`} className="block text-primary">Прогресс</Link>}
                  {u.id !== me.id && (
                    <details>
                      <summary className="cursor-pointer text-xs text-bad">Удалить</summary>
                      <form action={deleteUserAction} className="mt-1 space-y-1 rounded-lg border border-bad/30 bg-bad/5 p-2 text-xs">
                        <input type="hidden" name="id" value={u.id} />
                        <label className="flex items-center gap-1"><input type="checkbox" name="confirm" required /> Удалить навсегда, со всеми ответами и платежами</label>
                        <button className="btn-danger py-1 text-xs">Удалить</button>
                      </form>
                    </details>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
