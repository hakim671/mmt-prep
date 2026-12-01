import "server-only";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import type { Role } from "./constants";

const COOKIE = "sid";
const secret = () => {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) throw new Error("AUTH_SECRET must be set (32+ chars)");
  return new TextEncoder().encode(s);
};

export const hashPassword = (p: string) => bcrypt.hash(p, 10);
export const checkPassword = (p: string, h: string) => bcrypt.compare(p, h);

export function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, "");
  return digits.startsWith("992") ? digits : digits.length === 9 ? "992" + digits : digits;
}

/** Вход: запись о сессии (устройство) + cookie с её id. */
export async function startSession(userId: string) {
  const userAgent = ((await headers()).get("user-agent") ?? "").slice(0, 400);
  const session = await db.session.create({ data: { userId, userAgent } });
  const token = await new SignJWT({ uid: userId, sid: session.id })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30,
  });
}

async function readToken() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    return payload.sid ? { uid: String(payload.uid), sid: String(payload.sid) } : null; // старые cookie без sid недействительны
  } catch {
    return null;
  }
}

/** Выход на этом устройстве. */
export async function endSession() {
  const t = await readToken();
  if (t) await db.session.deleteMany({ where: { id: t.sid } });
  (await cookies()).delete(COOKIE);
}

/** id сессии текущего устройства. */
export async function currentSessionId() {
  return (await readToken())?.sid ?? null;
}

const SEEN_EVERY_MS = 5 * 60_000; // «последняя активность» обновляется не чаще раза в 5 минут

export async function currentUser() {
  const t = await readToken();
  if (!t) return null;
  // Сессия удалена (выход на этом устройстве из профиля) — пользователь больше не вошёл
  const session = await db.session.findUnique({ where: { id: t.sid }, include: { user: { include: { student: true } } } });
  if (!session || session.userId !== t.uid) return null;
  if (Date.now() - session.lastSeenAt.getTime() > SEEN_EVERY_MS) {
    await db.session.update({ where: { id: session.id }, data: { lastSeenAt: new Date() } }).catch(() => {});
  }
  return session.user;
}

export type CurrentUser = NonNullable<Awaited<ReturnType<typeof currentUser>>>;

export async function requireUser(roles?: Role[]) {
  const u = await currentUser();
  if (!u) redirect("/login");
  if (roles && !roles.includes(u.role as Role)) redirect("/");
  return u;
}

export async function requireStudent() {
  const u = await requireUser(["STUDENT"]);
  if (!u.student) redirect("/login");
  return u as CurrentUser & { student: NonNullable<CurrentUser["student"]> };
}
