import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { EXAM } from "@/lib/constants";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n";
import { nextStep } from "@/lib/student";
import { startExamAction } from "../actions/exam";

export default async function ExamStart({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const u = await requireStudent();
  const { kind: k } = await searchParams;
  const kind = k === "CHECKIN" ? "CHECKIN" : "DIAGNOSTIC";
  const step = nextStep(u.student);
  const expected = kind === "DIAGNOSTIC" ? "/exam?kind=DIAGNOSTIC" : "/exam?kind=CHECKIN";
  if (step !== expected) redirect(step ?? "/practice");
  const { t } = await getT();
  const open = await db.exam.findFirst({ where: { userId: u.id, kind, finishedAt: null, deadlineAt: { gt: new Date() } } });
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <h1 className="h1">{kind === "DIAGNOSTIC" ? t.diagTitle : t.checkinTitle}</h1>
      <div className="card space-y-2">
        <p>{kind === "DIAGNOSTIC" ? t.diagIntro : t.checkinIntro}</p>
        <p className="text-sm text-muted">{EXAM.minutes} min · ~{EXAM.perSubject * 4} {t.question.toLowerCase()}</p>
      </div>
      <form action={startExamAction}>
        <input type="hidden" name="kind" value={kind} />
        <button className="btn-primary w-full text-base">{open ? t.continue : t.startExam}</button>
      </form>
    </div>
  );
}
