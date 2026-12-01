import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { loadExamForUser } from "@/lib/exams";
import { getT } from "@/lib/i18n";
import { ExamRunner } from "./ExamRunner";

export default async function ExamPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireStudent();
  const { id } = await params;
  const data = await loadExamForUser(id, u.id);
  if (!data) notFound();
  if (data.exam.finishedAt) redirect(`/exam/${id}/result`);
  const { lang, t } = await getT();
  return (
    <ExamRunner
      examId={id}
      kind={data.exam.kind}
      deadline={data.exam.deadlineAt.getTime()}
      items={data.items.map((it) => ({ order: it.order, answer: it.answer, subject: lang === "ru" ? it.subjectRu : it.subjectTg, question: it.question }))}
      t={t}
    />
  );
}
