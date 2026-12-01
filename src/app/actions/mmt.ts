"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { startExam } from "@/lib/exams";

/** Полный пробный ММТ: доступен после оплаты и первого пробного теста. Можно сдавать сколько угодно раз. */
export async function startFullExamAction() {
  const u = await requireStudent();
  const p = u.student;
  if (!p.clusterId) redirect("/onboarding");
  if (!p.paidAt) redirect("/pay");
  if (!p.diagnosticDoneAt) redirect("/exam?kind=DIAGNOSTIC");
  const exam = await startExam(u.id, "FULL");
  redirect(`/exam/${exam.id}`);
}

/** Целевая специальность ученика (из его кластера). Пустое значение — самая частая раскладка кластера. */
export async function setTargetSpecialtyAction(fd: FormData) {
  const u = await requireStudent();
  const id = String(fd.get("specialtyId") ?? "");
  let targetSpecialtyId: string | null = null;
  if (id) {
    const spec = await db.specialty.findUnique({ where: { id } });
    if (spec && spec.clusterId === u.student.clusterId) targetSpecialtyId = spec.id;
  }
  await db.studentProfile.update({ where: { id: u.student.id }, data: { targetSpecialtyId } });
  revalidatePath("/mmt");
}
