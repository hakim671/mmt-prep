"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, currentSessionId, hashPassword, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** Смена ФИО. */
export async function updateNameAction(fd: FormData) {
  const u = await requireUser();
  const name = String(fd.get("name") ?? "").trim().slice(0, 100);
  if (!name) redirect("/profile?e=name");
  await db.user.update({ where: { id: u.id }, data: { name } });
  redirect("/profile?ok=name");
}

/** Смена пароля: нужен текущий пароль. После смены на всех других устройствах выполняется выход. */
export async function changePasswordAction(fd: FormData) {
  const u = await requireUser();
  const current = String(fd.get("current") ?? "");
  const next = String(fd.get("next") ?? "");
  const repeat = String(fd.get("repeat") ?? "");
  if (!(await checkPassword(current, u.passwordHash))) redirect("/profile?e=pw#password");
  if (next.length < 6) redirect("/profile?e=short#password");
  if (next !== repeat) redirect("/profile?e=mismatch#password");
  const sid = await currentSessionId();
  await db.$transaction([
    db.user.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(next) } }),
    db.session.deleteMany({ where: { userId: u.id, ...(sid ? { id: { not: sid } } : {}) } }),
  ]);
  redirect("/profile?ok=pw#password");
}

/** Выход на выбранном устройстве (только своём). */
export async function signOutDeviceAction(fd: FormData) {
  const u = await requireUser();
  await db.session.deleteMany({ where: { id: String(fd.get("id") ?? ""), userId: u.id } });
  revalidatePath("/profile");
}

/** Выход на всех устройствах, кроме текущего. */
export async function signOutOthersAction() {
  const u = await requireUser();
  const sid = await currentSessionId();
  await db.session.deleteMany({ where: { userId: u.id, ...(sid ? { id: { not: sid } } : {}) } });
  revalidatePath("/profile");
}
