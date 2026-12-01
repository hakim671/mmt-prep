// HTTP smoke test against a running server on :3100. Run from the project dir:
// npx tsx --conditions=react-server scripts/smoke.ts (сервер: npx next start -p 3100)
import fs from "node:fs";
import { SignJWT } from "jose";
import { db } from "../src/lib/db";
import { finishExam, startExam } from "../src/lib/exams";

const env = Object.fromEntries(
  fs.readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.startsWith("#"))
    .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^"|"$/g, "")]),
);
const secret = new TextEncoder().encode(env.AUTH_SECRET);
// Вход = запись сессии в базе + cookie с её id (как startSession)
const token = async (uid: string) => {
  const s = await db.session.create({ data: { userId: uid, userAgent: "smoke" } });
  return new SignJWT({ uid, sid: s.id }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("1h").sign(secret);
};
const BASE = "http://localhost:3100";

async function get(path: string, uid?: string, lang = "tg") {
  const cookie = [`lang=${lang}`, uid ? `sid=${await token(uid)}` : ""].filter(Boolean).join("; ");
  const r = await fetch(BASE + path, { headers: { cookie }, redirect: "manual" });
  return { status: r.status, loc: r.headers.get("location"), body: r.status === 200 ? await r.text() : "" };
}

async function main() {
  await db.user.deleteMany({ where: { phone: "992888000001" } });
  const st = await db.user.create({
    data: { phone: "992888000001", name: "Smoke Student", passwordHash: "-", role: "STUDENT",
      student: { create: { clusterId: 1, examLang: "tg", paidAt: new Date() } } },
  });
  const admin = await db.user.findFirstOrThrow({ where: { role: "ADMIN" } });

  const checks: [string, string | undefined, (r: Awaited<ReturnType<typeof get>>) => boolean, string?][] = [
    ["/", undefined, (r) => r.status === 200 && r.body.includes("Оғоз кардан")],
    ["/login", undefined, (r) => r.status === 200],
    ["/register", undefined, (r) => r.status === 200 && r.body.includes("Сабти ном")],
    ["/practice", undefined, (r) => r.status === 307 && r.loc!.includes("/login")],
    ["/practice", st.id, (r) => r.status === 307 && r.loc!.includes("/exam?kind=DIAGNOSTIC")],
    ["/exam?kind=DIAGNOSTIC", st.id, (r) => r.status === 200 && r.body.includes("Тести озмоишии аввал")],
    ["/onboarding", st.id, (r) => r.status === 200 && r.body.includes("Табиӣ ва техникӣ")],
    ["/api/practice/next", undefined, (r) => r.status === 401],
    ["/admin", st.id, (r) => r.status === 307],
    ["/mmt", st.id, (r) => r.status === 200 && r.body.includes("Аввал тести озмоишии аввалро супоред")],
  ];
  const results: string[] = [];
  const run = async () => {
    for (const [path, uid, ok, lang] of checks) {
      const r = await get(path, uid, lang);
      results.push(`${ok(r) ? "PASS" : "FAIL"} ${path} ${uid ? "(auth)" : ""} → ${r.status} ${r.loc ?? ""}`);
    }
    checks.length = 0;
  };
  await run();

  const ex = await startExam(st.id, "DIAGNOSTIC");
  checks.push(["/exam/" + ex.id, st.id, (r) => r.status === 200 && r.body.includes("Савол")]);
  await run();
  await finishExam(ex.id);
  checks.push(
    ["/exam/" + ex.id + "/result", st.id, (r) => r.status === 200 && r.body.includes("Мавзӯъҳои заиф")],
    ["/practice", st.id, (r) => r.status === 200],
    ["/api/practice/next?subject=math", st.id, (r) => r.status === 200 && r.body.includes(`"kind":"question"`)],
    ["/practice", st.id, (r) => r.status === 200 && r.body.includes("Кадом фанро машқ мекунед?")],
    ["/practice/physics", st.id, (r) => r.status === 200],
    ["/practice/history", st.id, (r) => r.status === 404],
    ["/progress", st.id, (r) => r.status === 200 && r.body.includes("Пешрафт")],
    ["/progress", st.id, (r) => r.status === 200 && r.body.includes("Освоено тем"), "ru"],
    ["/admin", admin.id, (r) => r.status === 200 && r.body.includes("Покрытие банка задач")],
    ["/admin/review", admin.id, (r) => r.status === 200 && (r.body.includes("Одобрить") || r.body.includes("Очередь пуста"))],
    ["/admin/questions", admin.id, (r) => r.status === 200],
    ["/admin/import", admin.id, (r) => r.status === 200],
    ["/admin/payments", admin.id, (r) => r.status === 200],
    ["/admin/users", admin.id, (r) => r.status === 200 && r.body.includes("Smoke Student")],
    ["/admin/topics", admin.id, (r) => r.status === 200 && r.body.includes("math.trig")],
    ["/admin/users/" + st.id, admin.id, (r) => r.status === 200 && r.body.includes("Назначить сейчас") && r.body.includes("Перенести")],
  );
  const q = await db.question.findFirstOrThrow({ where: { imageMode: "FULL" } });
  checks.push(["/admin/questions/" + q.id, admin.id, (r) => r.status === 200 && r.body.includes("Сохранить")]);
  const mq = await db.question.findFirstOrThrow({ where: { type: "MATCHING", status: "APPROVED" } });
  checks.push(["/admin/questions/" + mq.id, admin.id, (r) => r.status === 200]);
  await run();

  // Раздел «Экзамен»: полный пробный ММТ, место в кластере, таблица лидеров
  const full = await startExam(st.id, "FULL");
  checks.push(["/exam/" + full.id, st.id, (r) => r.status === 200 && r.body.includes("Имтиҳони озмоишии пурраи ММТ")]);
  await run();
  await finishExam(full.id);
  checks.push(
    ["/exam/" + full.id + "/result", st.id, (r) => r.status === 200 && r.body.includes("Ҷои шумо дар кластер") && r.body.includes("/ <!-- -->500")],
    ["/mmt", st.id, (r) => r.status === 200 && r.body.includes("Беҳтаринҳо дар кластер") && r.body.includes("Smoke S.") && r.body.includes("Ихтисоси мақсаднок")],
    ["/mmt", st.id, (r) => r.status === 200 && r.body.includes("Ваше место в кластере"), "ru"],
    ["/mmt", admin.id, (r) => r.status === 307],
    ["/profile", st.id, (r) => r.status === 200 && r.body.includes("Маълумоти шахсӣ") && r.body.includes("Smoke Student") && r.body.includes("Дастгоҳҳои пайвастшуда")],
    ["/profile", st.id, (r) => r.status === 200 && r.body.includes("Статистика") && r.body.includes("Ваше место в кластере"), "ru"],
    ["/profile", admin.id, (r) => r.status === 200 && !r.body.includes("Статистика"), "ru"],
    ["/profile", undefined, (r) => r.status === 307 && r.loc!.includes("/login")],
    ["/admin/specialties", admin.id, (r) => r.status === 200 && r.body.includes("Астрономия") && r.body.includes("Максимум баллов")],
  );
  await run();

  // Practice answer roundtrip via API
  const sid = await token(st.id);
  const next = await (await fetch(BASE + "/api/practice/next?subject=tajik", { headers: { cookie: `sid=${sid}` } })).json();
  const ans = await fetch(BASE + "/api/practice/answer", {
    method: "POST", headers: { cookie: `sid=${sid}`, "content-type": "application/json" },
    body: JSON.stringify({ questionId: next.question.id, answer: 0, timeMs: 30000, mode: next.mode }),
  });
  const aj = await ans.json();
  results.push(`${ans.status === 200 && typeof aj.correct === "boolean" ? "PASS" : "FAIL"} POST /api/practice/answer → ${ans.status} correct=${aj.correct}`);

  console.log(results.join("\n"));
  await db.user.deleteMany({ where: { phone: "992888000001" } });
  await db.session.deleteMany({ where: { userAgent: "smoke" } });
}
main().finally(() => db.$disconnect());
