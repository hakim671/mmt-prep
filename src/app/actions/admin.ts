"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { FULL_EXAM, TARGET_SECONDS } from "@/lib/constants";
import { generateExplanation } from "@/lib/generator";
import { importQuestions } from "@/lib/importer";

const adminOnly = () => requireUser(["ADMIN"]);
const staff = adminOnly;
const s = (fd: FormData, k: string) => String(fd.get(k) ?? "");

export async function reviewAction(fd: FormData) {
  const u = await staff();
  const id = s(fd, "id");
  const decision = s(fd, "decision");
  const note = s(fd, "note").slice(0, 500) || null;
  const q = await db.question.findUniqueOrThrow({ where: { id } });
  if (decision === "approve") {
    await db.question.update({
      where: { id },
      data: {
        status: "APPROVED", reviewedById: u.id, reviewedAt: new Date(), reviewNote: note,
        explanationStatus: q.explanation.trim() ? "APPROVED" : "NONE",
      },
    });
  } else if (decision === "reject") {
    await db.question.update({ where: { id }, data: { status: "REJECTED", reviewedById: u.id, reviewedAt: new Date(), reviewNote: note } });
  } else if (decision === "approve_expl") {
    await db.question.update({ where: { id }, data: { explanationStatus: q.explanation.trim() ? "APPROVED" : "NONE" } });
  }
  revalidatePath("/admin/review");
}

export async function saveQuestionAction(fd: FormData) {
  await staff();
  const id = s(fd, "id");
  const type = s(fd, "type");
  const options = s(fd, "options") || "[]";
  const answer = s(fd, "answer");
  try { JSON.parse(options); JSON.parse(answer); } catch { redirect(`/admin/questions/${id || "new"}?e=json`); }
  const explanation = s(fd, "explanation");
  const data = {
    topicId: s(fd, "topicId"),
    type,
    lang: s(fd, "lang"),
    difficulty: Math.min(3, Math.max(1, Number(s(fd, "difficulty")) || 2)),
    stem: s(fd, "stem"),
    options,
    answer,
    explanation,
    explanationStatus: s(fd, "explanationStatus") || (explanation.trim() ? "DRAFT" : "NONE"),
    imageUrl: s(fd, "imageUrl") || null,
    imageMode: s(fd, "imageUrl") && s(fd, "imageMode") === "FULL" ? "FULL" : "NONE",
    source: s(fd, "source") || "PAST",
    sourceRef: s(fd, "sourceRef") || null,
    status: s(fd, "status") || "PENDING",
    targetSeconds: Number(s(fd, "targetSeconds")) || TARGET_SECONDS[type] || 90,
  };
  const q = id ? await db.question.update({ where: { id }, data }) : await db.question.create({ data });
  redirect(`/admin/questions/${q.id}?saved=1`);
}

export async function deleteQuestionAction(fd: FormData) {
  await adminOnly();
  await db.question.delete({ where: { id: s(fd, "id") } });
  redirect("/admin/questions");
}

export async function explainAction(fd: FormData) {
  await staff();
  const id = s(fd, "id");
  try {
    await generateExplanation(id);
  } catch (e) {
    redirect(`/admin/questions/${id}?e=${encodeURIComponent((e as Error).message)}`);
  }
  redirect(`/admin/questions/${id}?saved=1`);
}

export async function importAction(fd: FormData) {
  await staff();
  const file = fd.get("file");
  const text = file instanceof File && file.size > 0 ? await file.text() : s(fd, "json");
  let res: Awaited<ReturnType<typeof importQuestions>>;
  try {
    res = await importQuestions(JSON.parse(text));
  } catch (e) {
    redirect(`/admin/import?e=${encodeURIComponent((e as Error).message)}`);
  }
  redirect(`/admin/import?created=${res.created}&skipped=${res.skipped}&errors=${res.errors.length}`);
}

export async function paymentAction(fd: FormData) {
  await adminOnly();
  const id = s(fd, "id");
  const p = await db.payment.findUniqueOrThrow({ where: { id } });
  if (s(fd, "decision") === "confirm") {
    await db.$transaction([
      db.payment.update({ where: { id }, data: { status: "PAID", confirmedAt: new Date() } }),
      db.studentProfile.update({ where: { userId: p.userId }, data: { paidAt: new Date() } }),
    ]);
  } else {
    await db.payment.update({ where: { id }, data: { status: "REJECTED" } });
  }
  revalidatePath("/admin/payments");
}

export async function setRoleAction(fd: FormData) {
  await adminOnly();
  const role = s(fd, "role");
  if (!["ADMIN", "STUDENT"].includes(role)) return;
  await db.user.update({ where: { id: s(fd, "id") }, data: { role } });
  revalidatePath("/admin/users");
}

/** Дата следующего пробного теста ученика: «сейчас» или конкретный день (по времени Душанбе). */
export async function scheduleTestAction(fd: FormData) {
  await adminOnly();
  const id = s(fd, "id");
  const p = await db.studentProfile.findUnique({ where: { userId: id } });
  if (!p) redirect("/admin/users");
  if (!p.diagnosticDoneAt) redirect(`/admin/users/${id}?e=nodiag`);
  let due: Date;
  if (s(fd, "mode") === "now") {
    due = new Date();
  } else {
    const d = s(fd, "date");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) redirect(`/admin/users/${id}?e=date`);
    due = new Date(`${d}T00:00:00+05:00`);
  }
  await db.studentProfile.update({ where: { userId: id }, data: { nextCheckinDue: due } });
  redirect(`/admin/users/${id}?scheduled=1`);
}

/** Удаление одного пользователя (вместе с его ответами, экзаменами, прогрессом и платежами). */
export async function deleteUserAction(fd: FormData) {
  const me = await adminOnly();
  const id = s(fd, "id");
  if (id === me.id) redirect("/admin/users?e=self");
  if (fd.get("confirm") !== "on") redirect("/admin/users?e=confirm");
  const u = await db.user.findUnique({ where: { id } });
  if (!u) redirect("/admin/users");
  await db.user.delete({ where: { id } });
  redirect(`/admin/users?deleted=${encodeURIComponent(u.name)}`);
}

export async function grantAccessAction(fd: FormData) {
  await adminOnly();
  await db.studentProfile.update({ where: { userId: s(fd, "id") }, data: { paidAt: new Date() } });
  revalidatePath("/admin/users");
}

export async function topicAction(fd: FormData) {
  await adminOnly();
  await db.topic.update({
    where: { id: s(fd, "id") },
    data: { blueprint: Math.max(0, Number(s(fd, "blueprint")) || 0), nameTg: s(fd, "nameTg"), nameRu: s(fd, "nameRu") },
  });
  revalidatePath("/admin/topics");
}

/** Пересчёт сложности по реальной статистике ответов (≥ 30 ответов на вопрос). */
export async function calibrateAction() {
  await adminOnly();
  const stats = await db.attempt.groupBy({ by: ["questionId"], _avg: { score: true }, _count: { _all: true } });
  let changed = 0;
  for (const st of stats) {
    if (st._count._all < 30 || st._avg.score === null) continue;
    const d = st._avg.score >= 0.75 ? 1 : st._avg.score <= 0.4 ? 3 : 2;
    const r = await db.question.updateMany({ where: { id: st.questionId, NOT: { difficulty: d } }, data: { difficulty: d } });
    changed += r.count;
  }
  redirect(`/admin?calibrated=${changed}`);
}

/** Специальности: добавить вручную (максимумы А1–А4, сумма 500) или удалить добавленную вручную. */
export async function specialtyAction(fd: FormData) {
  await adminOnly();
  const op = s(fd, "op");
  if (op === "delete") {
    await db.specialty.deleteMany({ where: { id: s(fd, "id"), source: "manual" } });
    revalidatePath("/admin/specialties");
    return;
  }
  const clusterId = Number(s(fd, "clusterId"));
  const a = ["a1", "a2", "a3", "a4"].map((k) => Number(s(fd, k)));
  const nameTg = s(fd, "nameTg").trim().slice(0, 200);
  const nameRu = s(fd, "nameRu").trim().slice(0, 200) || nameTg;
  const university = s(fd, "university").trim().slice(0, 200);
  if (
    ![1, 2, 3, 4, 5].includes(clusterId) || !nameTg || a.some((x) => !Number.isInteger(x) || x <= 0) ||
    a.reduce((x, y) => x + y, 0) !== FULL_EXAM.maxScore
  ) {
    redirect("/admin/specialties?e=1");
  }
  await db.specialty.upsert({
    where: { clusterId_nameTg_a1_a2_a3_a4: { clusterId, nameTg, a1: a[0], a2: a[1], a3: a[2], a4: a[3] } },
    create: { clusterId, nameTg, nameRu, university, a1: a[0], a2: a[1], a3: a[2], a4: a[3] },
    update: { nameRu, university },
  });
  redirect(`/admin/specialties?c=${clusterId}`);
}
