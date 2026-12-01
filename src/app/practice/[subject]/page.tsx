import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { MASTERY } from "@/lib/constants";
import { getT, nm } from "@/lib/i18n";
import { nextStep, studentSubjects } from "@/lib/student";
import { PracticeClient } from "../PracticeClient";

/** Тренировка по одному выбранному предмету. */
export default async function PracticeSubject({ params }: { params: Promise<{ subject: string }> }) {
  const u = await requireStudent();
  const step = nextStep(u.student);
  if (step) redirect(step);
  const { subject } = await params;
  const subjects = await studentSubjects(u.student);
  const current = subjects.find((s) => s.id === subject);
  if (!current) notFound();
  const { lang, t } = await getT();
  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap items-center gap-2">
        <Link href="/practice" className="btn py-1.5">← {t.allSubjects}</Link>
        {subjects.map((s) => (
          <Link
            key={s.id}
            href={`/practice/${s.id}`}
            className={`rounded-xl border px-3 py-1.5 text-sm ${s.id === subject ? "border-primary bg-primary text-white" : "border-line bg-card hover:bg-bg"}`}
          >
            {nm(s, lang)}
          </Link>
        ))}
      </nav>
      <PracticeClient key={subject} subject={subject} t={t} lang={lang} threshold={MASTERY.threshold} />
    </div>
  );
}
