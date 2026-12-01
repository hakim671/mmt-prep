import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { paymentAction } from "../../actions/admin";

export default async function PaymentsPage() {
  await requireUser(["ADMIN"]);
  const payments = await db.payment.findMany({ include: { user: true }, orderBy: [{ status: "asc" }, { createdAt: "desc" }], take: 200 });
  return (
    <div className="card overflow-x-auto p-0">
      <table className="tbl">
        <thead><tr><th>Дата</th><th>Ученик</th><th>Телефон</th><th>Сумма</th><th>Номер операции</th><th>Статус</th><th></th></tr></thead>
        <tbody>
          {payments.map((p) => (
            <tr key={p.id}>
              <td>{p.createdAt.toLocaleString("ru-RU")}</td>
              <td>{p.user.name}</td>
              <td>+{p.user.phone}</td>
              <td>{(p.amountCents / 100).toFixed(2)} {p.currency}</td>
              <td className="font-mono">{p.reference}</td>
              <td>{p.status}</td>
              <td>
                {p.status === "PENDING" && (
                  <form action={paymentAction} className="flex gap-1">
                    <input type="hidden" name="id" value={p.id} />
                    <button name="decision" value="confirm" className="btn-primary py-1">Подтвердить</button>
                    <button name="decision" value="reject" className="btn-danger py-1">Отклонить</button>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
