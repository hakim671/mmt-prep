import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { db } from "@/lib/db";
import { PRICE_CENTS } from "@/lib/constants";
import { getT } from "@/lib/i18n";
import { payAction } from "../actions/student";

export default async function PayPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const u = await requireStudent();
  if (!u.student.clusterId) redirect("/onboarding");
  if (u.student.paidAt) redirect("/exam?kind=DIAGNOSTIC");
  const { t } = await getT();
  const { sent } = await searchParams;
  const pending = await db.payment.findFirst({ where: { userId: u.id, status: "PENDING" } });
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="h1">{t.payTitle}</h1>
      <div className="card space-y-3">
        <div className="text-4xl font-bold">${(PRICE_CENTS / 100).toFixed(0)}</div>
        <p className="text-muted">{t.payText}</p>
      </div>
      {pending || sent ? (
        <p className="card border-warn/40 bg-warn/5">{t.payPending}</p>
      ) : (
        <form action={payAction} className="card space-y-3">
          {/* TODO: подключить платёжную систему (Alif / Dushanbe City / Корти Милли). Пока — ручное подтверждение в админке. */}
          <p className="text-sm text-muted">{t.payInstructions}</p>
          <div>
            <label className="label" htmlFor="reference">{t.payReference}</label>
            <input id="reference" name="reference" required className="input" />
          </div>
          <button className="btn-primary w-full">{t.iPaid}</button>
        </form>
      )}
    </div>
  );
}
