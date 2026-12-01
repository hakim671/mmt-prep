import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { db } from "@/lib/db";
import { getT, nm } from "@/lib/i18n";
import { onboardingAction } from "../actions/student";

export default async function Onboarding() {
  const u = await requireStudent();
  if (u.student.diagnosticDoneAt) redirect("/practice");
  const { lang, t } = await getT();
  const clusters = await db.cluster.findMany({
    orderBy: { id: "asc" },
    include: { subjects: { include: { subject: true }, orderBy: { order: "asc" } } },
  });
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="h1">{t.chooseCluster}</h1>
      <form action={onboardingAction} className="space-y-4">
        <div className="space-y-2">
          {clusters.map((c) => (
            <label key={c.id} className="card flex cursor-pointer gap-3 has-[:checked]:border-primary has-[:checked]:ring-2 has-[:checked]:ring-primary/20">
              <input type="radio" name="cluster" value={c.id} required defaultChecked={u.student.clusterId === c.id} className="mt-1" />
              <div>
                <div className="font-semibold">{t.cluster} {c.id}. {nm(c, lang)}</div>
                <div className="text-sm text-muted">
                  {[...new Map(c.subjects.map((s) => [s.order, c.subjects.filter((x) => x.order === s.order)])).values()]
                    .map((group) => group.map((s) => nm(s.subject, lang)).join(" / "))
                    .join(" · ")}
                </div>
              </div>
            </label>
          ))}
        </div>
        <fieldset className="card">
          <legend className="label">{t.examLang}</legend>
          <div className="flex gap-4">
            <label className="flex items-center gap-2"><input type="radio" name="examLang" value="tg" defaultChecked={u.student.examLang !== "ru"} /> {t.langTg}</label>
            <label className="flex items-center gap-2"><input type="radio" name="examLang" value="ru" defaultChecked={u.student.examLang === "ru"} /> {t.langRu}</label>
          </div>
        </fieldset>
        <button className="btn-primary w-full">{t.continue}</button>
      </form>
    </div>
  );
}
