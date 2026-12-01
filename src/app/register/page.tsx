import Link from "next/link";
import { getT } from "@/lib/i18n";
import { registerAction } from "../actions/auth";

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { t } = await getT();
  const { e } = await searchParams;
  const err = e === "taken" ? t.phoneTaken : e === "short" ? t.passwordShort : e ? t.wrongCreds : null;
  return (
    <div className="mx-auto max-w-sm space-y-4">
      <h1 className="h1">{t.register}</h1>
      {err && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{err}</p>}
      <form action={registerAction} className="card space-y-4">
        <div>
          <label className="label" htmlFor="name">{t.name}</label>
          <input id="name" name="name" required className="input" autoComplete="name" />
        </div>
        <div>
          <label className="label" htmlFor="phone">{t.phone}</label>
          <input id="phone" name="phone" type="tel" required placeholder="+992 ..." className="input" autoComplete="tel" />
        </div>
        <div>
          <label className="label" htmlFor="password">{t.password}</label>
          <input id="password" name="password" type="password" minLength={6} required className="input" autoComplete="new-password" />
        </div>
        <button className="btn-primary w-full">{t.register}</button>
      </form>
      <p className="text-sm text-muted">{t.haveAccount} <Link href="/login" className="text-primary">{t.login}</Link></p>
    </div>
  );
}
