import { currentSessionId, requireUser } from "@/lib/auth";
import { FULL_EXAM } from "@/lib/constants";
import { db } from "@/lib/db";
import { deviceName, formatPhone } from "@/lib/device";
import { getT, nm } from "@/lib/i18n";
import { clusterRanking, predictFractions, scoreWithLayout, studentLayout } from "@/lib/mmt";
import { studentSubjects } from "@/lib/student";
import { changePasswordAction, signOutDeviceAction, signOutOthersAction, updateNameAction } from "../actions/profile";

/** Профиль: личные данные, смена пароля, подключённые устройства и статистика ученика. */
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ e?: string; ok?: string }> }) {
  const u = await requireUser();
  const { e, ok } = await searchParams;
  const { lang, t } = await getT();
  const fmtDate = (d: Date) => d.toLocaleDateString(lang === "ru" ? "ru-RU" : "tg-TJ");
  const fmtDateTime = (d: Date) => d.toLocaleString(lang === "ru" ? "ru-RU" : "tg-TJ", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const [sessions, sid] = await Promise.all([
    db.session.findMany({ where: { userId: u.id }, orderBy: { lastSeenAt: "desc" } }),
    currentSessionId(),
  ]);
  const stats = u.student?.clusterId ? await studentStats(u.id, u.student) : null;
  const pwError = e === "pw" ? t.pwWrong : e === "short" ? t.passwordShort : e === "mismatch" ? t.pwMismatch : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <h1 className="h1">{t.profile}</h1>

      <section className="card space-y-4">
        <h2 className="h2">{t.personalData}</h2>
        <form action={updateNameAction} className="space-y-1">
          <label className="label" htmlFor="name">{t.name}</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input id="name" name="name" defaultValue={u.name} required maxLength={100} className="input" autoComplete="name" />
            <button className="btn">{t.save}</button>
          </div>
          {ok === "name" && <p className="text-sm text-ok">{t.nameSaved}</p>}
        </form>
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-muted">{t.phone}</dt>
            <dd className="font-medium">{formatPhone(u.phone)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted">{t.registeredAt}</dt>
            <dd className="font-medium">{fmtDate(u.createdAt)}</dd>
          </div>
        </dl>
      </section>

      <section id="password" className="card space-y-3">
        <h2 className="h2">{t.password}</h2>
        <p className="text-sm text-muted">{t.passwordHidden}</p>
        {ok === "pw" && <p className="rounded-xl bg-ok/10 p-3 text-sm text-ok">{t.pwChanged}</p>}
        {pwError && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">{pwError}</p>}
        <form action={changePasswordAction} className="grid gap-2 sm:grid-cols-3">
          <input name="current" type="password" required placeholder={t.currentPassword} className="input" autoComplete="current-password" />
          <input name="next" type="password" required minLength={6} placeholder={t.newPassword} className="input" autoComplete="new-password" />
          <input name="repeat" type="password" required minLength={6} placeholder={t.repeatPassword} className="input" autoComplete="new-password" />
          <button className="btn-primary sm:col-span-3 sm:justify-self-start">{t.changePassword}</button>
        </form>
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="h2">{t.devices}</h2>
          <span className="text-sm text-muted">{t.devicesCount}: <b className="text-fg">{sessions.length}</b></span>
        </div>
        <ul className="divide-y divide-line">
          {sessions.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <div className="font-medium">
                  {deviceName(s.userAgent) ?? t.unknownDevice}
                  {s.id === sid && <span className="badge ml-2 border-primary/40 text-primary">{t.thisDevice}</span>}
                </div>
                <div className="text-xs text-muted">{t.lastActive}: {fmtDateTime(s.lastSeenAt)}</div>
              </div>
              {s.id !== sid && (
                <form action={signOutDeviceAction}>
                  <input type="hidden" name="id" value={s.id} />
                  <button className="btn py-1 text-xs">{t.signOutDevice}</button>
                </form>
              )}
            </li>
          ))}
        </ul>
        {sessions.length > 1 && (
          <form action={signOutOthersAction}>
            <button className="btn-danger text-sm">{t.signOutOthers}</button>
          </form>
        )}
      </section>

      {stats && (
        <section className="card space-y-3">
          <h2 className="h2">{t.stats}</h2>
          <div className="text-sm text-muted">{t.cluster} {stats.cluster.id}. {nm(stats.cluster, lang)}</div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat label={t.yourPlace} value={stats.place !== null ? String(stats.place) : "—"} accent />
            <Stat label={t.lastFullExam} value={stats.lastFull !== null ? `${stats.lastFull} / ${FULL_EXAM.maxScore}` : "—"} />
            <Stat label={t.forecast} value={stats.forecast !== null ? `${stats.forecast} / ${FULL_EXAM.maxScore}` : "—"} />
            <Stat label={t.topicsMastered} value={`${stats.mastered}/${stats.topics}`} />
            <Stat label={t.solved} value={String(stats.solved)} />
            <Stat label={t.accuracy} value={stats.solved ? `${stats.accuracy}%` : "—"} />
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">{t.targetSpecialty}</dt>
              <dd className="font-medium">{stats.specialty ? nm(stats.specialty, lang) : t.specialtyDefault}</dd>
            </div>
            <div>
              <dt className="text-muted">{t.paidSince}</dt>
              <dd className="font-medium">{u.student?.paidAt ? fmtDate(u.student.paidAt) : t.notPaid}</dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
}

async function studentStats(userId: string, p: { clusterId: number | null; targetSpecialtyId: string | null; examLang: string }) {
  const clusterId = p.clusterId!;
  const [cluster, ranking, prediction, mine, lastFull, subjects, solved, correct] = await Promise.all([
    db.cluster.findUniqueOrThrow({ where: { id: clusterId } }),
    clusterRanking(clusterId),
    predictFractions(userId),
    studentLayout(p),
    db.exam.findFirst({ where: { userId, kind: "FULL", finishedAt: { not: null } }, orderBy: { finishedAt: "desc" }, select: { score: true } }),
    studentSubjects(p),
    db.attempt.count({ where: { userId } }),
    db.attempt.count({ where: { userId, correct: true } }),
  ]);
  const ids = subjects.flatMap((s) => s.topics.map((x) => x.id));
  const mastered = await db.topicState.count({ where: { userId, topicId: { in: ids }, status: "MASTERED" } });
  return {
    cluster,
    place: ranking.find((r) => r.userId === userId)?.place ?? null,
    lastFull: lastFull?.score != null ? Math.round(lastFull.score * FULL_EXAM.maxScore) : null,
    forecast: prediction ? Math.round(scoreWithLayout(prediction.fractions, prediction.order, mine.layout)) : null,
    specialty: mine.specialty,
    topics: ids.length,
    mastered,
    solved,
    accuracy: solved ? Math.round((correct / solved) * 100) : 0,
  };
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`text-2xl font-bold ${accent ? "text-primary" : ""}`}>{value}</div>
    </div>
  );
}
