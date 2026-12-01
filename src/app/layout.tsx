import type { Metadata } from "next";
import Link from "next/link";
import "katex/dist/katex.min.css";
import "./globals.css";
import { currentUser } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { logoutAction, setLangAction } from "./actions/auth";

export const metadata: Metadata = {
  title: "Омода — омодагӣ ба ММТ",
  description: "Адаптивная подготовка к ММТ (Маркази миллии тестӣ)",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { lang, t } = await getT();
  const user = await currentUser();
  const links: { href: string; label: string }[] = [];
  if (user?.role === "STUDENT") links.push({ href: "/practice", label: t.practice }, { href: "/theory", label: t.theory }, { href: "/progress", label: t.progress }, { href: "/mmt", label: t.mmt });
  if (user?.role === "ADMIN") links.push({ href: "/admin", label: t.admin });
  if (user) links.push({ href: "/profile", label: t.profile });

  return (
    <html lang={lang === "ru" ? "ru" : "tg"}>
      <body className="min-h-screen antialiased">
        <header className="border-b border-line bg-card">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-3">
            <Link href="/" className="text-lg font-bold text-primary">{t.appName}</Link>
            <nav className="flex flex-1 flex-wrap gap-1">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className="rounded-lg px-3 py-1.5 text-sm hover:bg-bg">{l.label}</Link>
              ))}
            </nav>
            <form action={setLangAction} className="flex overflow-hidden rounded-lg border border-line text-xs">
              <button name="lang" value="tg" className={`px-2 py-1 ${lang === "tg" ? "bg-primary text-white" : ""}`}>ТҶ</button>
              <button name="lang" value="ru" className={`px-2 py-1 ${lang === "ru" ? "bg-primary text-white" : ""}`}>РУ</button>
            </form>
            {user ? (
              <form action={logoutAction}>
                <button className="text-sm text-muted hover:text-fg">{t.logout}</button>
              </form>
            ) : (
              <Link href="/login" className="text-sm text-muted hover:text-fg">{t.login}</Link>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-6">{children}</main>
      </body>
    </html>
  );
}
