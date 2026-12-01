import { redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { getT } from "@/lib/i18n";
import { ProgressView } from "@/components/ProgressView";

export default async function ProgressPage() {
  const u = await requireStudent();
  if (!u.student.clusterId) redirect("/onboarding");
  const { lang, t } = await getT();
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="h1">{t.progress}</h1>
      </div>
      <ProgressView userId={u.id} t={t} lang={lang} />
    </div>
  );
}
