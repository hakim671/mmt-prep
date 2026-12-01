"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { checkPassword, endSession, hashPassword, normalizePhone, startSession } from "@/lib/auth";

export async function setLangAction(fd: FormData) {
  const lang = fd.get("lang") === "ru" ? "ru" : "tg";
  (await cookies()).set("lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}

function homeFor(role: string) {
  if (role === "ADMIN") return "/admin";
  return "/practice";
}

export async function loginAction(fd: FormData) {
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  const password = String(fd.get("password") ?? "");
  const user = await db.user.findUnique({ where: { phone } });
  if (!user || !(await checkPassword(password, user.passwordHash))) redirect("/login?e=creds");
  await startSession(user.id);
  redirect(homeFor(user.role));
}

export async function registerAction(fd: FormData) {
  const phone = normalizePhone(String(fd.get("phone") ?? ""));
  const password = String(fd.get("password") ?? "");
  const name = String(fd.get("name") ?? "").trim().slice(0, 100);
  if (password.length < 6) redirect("/register?e=short");
  if (phone.length < 9 || !name) redirect("/register?e=creds");
  if (await db.user.findUnique({ where: { phone } })) redirect("/register?e=taken");
  const lang = (await cookies()).get("lang")?.value === "ru" ? "ru" : "tg";

  const user = await db.user.create({
    data: {
      phone, name, role: "STUDENT", uiLang: lang, passwordHash: await hashPassword(password),
      student: { create: { examLang: lang } },
    },
  });
  await startSession(user.id);
  redirect("/onboarding");
}
