import Link from "next/link";
import { getT } from "@/lib/i18n";
import { loginAction } from "../actions/auth";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { t } = await getT();
  const { e } = await searchParams;
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="h1">{t.login}</h1>
      {e && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{t.wrongCreds}</p>}
      <form action={loginAction} className="card space-y-4">
        <div>
          <label className="label" htmlFor="phone">{t.phone}</label>
          <input id="phone" name="phone" type="tel" required placeholder="+992 ..." className="input" autoComplete="tel" />
        </div>
        <div>
          <label className="label" htmlFor="password">{t.password}</label>
          <input id="password" name="password" type="password" required className="input" autoComplete="current-password" />
        </div>
        <button className="btn-primary w-full">{t.login}</button>
      </form>
      <p className="text-sm text-muted">{t.noAccount} <Link href="/register" className="text-primary">{t.register}</Link></p>
    </div>
  );
}
