"use server";

import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { startExam, type ExamKind } from "@/lib/exams";

export async function startExamAction(fd: FormData) {
  const u = await requireStudent();
  const kind: ExamKind = fd.get("kind") === "CHECKIN" ? "CHECKIN" : "DIAGNOSTIC";
  const p = u.student;
  if (!p.clusterId) redirect("/onboarding");
  if (!p.paidAt) redirect("/pay");
  if (kind === "DIAGNOSTIC" && p.diagnosticDoneAt) redirect("/practice");
  if (kind === "CHECKIN" && (!p.diagnosticDoneAt || !p.nextCheckinDue || p.nextCheckinDue.getTime() > Date.now())) redirect("/practice");
  const exam = await startExam(u.id, kind);
  redirect(`/exam/${exam.id}`);
}
