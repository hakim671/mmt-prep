import Link from "next/link";
import { requireUser } from "@/lib/auth";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireUser(["ADMIN"]);
  const links = [
    ["/admin", "Обзор"],
    ["/admin/review", "Проверка"],
    ["/admin/questions", "Вопросы"],
    ["/admin/import", "Импорт"],
    ["/admin/payments", "Платежи"],
    ["/admin/users", "Пользователи"],
    ["/admin/topics", "Темы"],
    ["/admin/specialties", "ММТ: баллы"],
  ];
  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap gap-1 rounded-2xl border border-line bg-card p-1">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="rounded-xl px-3 py-1.5 text-sm hover:bg-bg">{label}</Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
