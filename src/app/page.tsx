import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";

export default async function Home() {
  const user = await currentUser();
  if (user?.role === "STUDENT") redirect("/practice");
  if (user?.role === "ADMIN") redirect("/admin");
  const { t } = await getT();
  const steps = [t.how1, t.how2, t.how3, t.how4];
  return (
    <div className="space-y-8 py-6">
      <section className="space-y-4">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.heroTitle}</h1>
        <p className="max-w-2xl text-lg text-muted">{t.heroText}</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/register" className="btn-primary text-base">{t.start}</Link>
          <Link href="/login" className="btn text-base">{t.login}</Link>
        </div>
      </section>
      <ol className="grid gap-3 sm:grid-cols-4">
        {steps.map((s, i) => (
          <li key={i} className="card">
            <div className="mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 font-bold text-primary">{i + 1}</div>
            <div className="font-medium">{s}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}
