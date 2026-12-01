"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireStudent } from "@/lib/auth";
import { PRICE_CENTS } from "@/lib/constants";

export async function onboardingAction(fd: FormData) {
  const u = await requireStudent();
  const clusterId = Number(fd.get("cluster"));
  const examLang = fd.get("examLang") === "ru" ? "ru" : "tg";
  if (![1, 2, 3, 4, 5].includes(clusterId)) redirect("/onboarding");
  // Кластер можно менять только до диагностики
  if (u.student.diagnosticDoneAt) redirect("/practice");
  await db.studentProfile.update({ where: { id: u.student.id }, data: { clusterId, examLang } });
  redirect(u.student.paidAt ? "/exam?kind=DIAGNOSTIC" : "/pay");
}

export async function payAction(fd: FormData) {
  const u = await requireStudent();
  if (u.student.paidAt) redirect("/exam?kind=DIAGNOSTIC");
  const reference = String(fd.get("reference") ?? "").trim().slice(0, 100);
  if (!reference) redirect("/pay?e=1");
  // Временный режим для разработки: оплата подтверждается сразу
  if (process.env.DEV_AUTO_PAY === "1") {
    await db.$transaction([
      db.payment.create({ data: { userId: u.id, amountCents: PRICE_CENTS, reference, status: "PAID", confirmedAt: new Date() } }),
      db.studentProfile.update({ where: { id: u.student.id }, data: { paidAt: new Date() } }),
    ]);
    redirect("/exam?kind=DIAGNOSTIC");
  }
  const pending = await db.payment.findFirst({ where: { userId: u.id, status: "PENDING" } });
  if (!pending) await db.payment.create({ data: { userId: u.id, amountCents: PRICE_CENTS, reference } });
  redirect("/pay?sent=1");
}
