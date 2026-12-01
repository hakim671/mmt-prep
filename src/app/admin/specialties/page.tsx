import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { FULL_EXAM } from "@/lib/constants";
import { db } from "@/lib/db";
import { getT } from "@/lib/i18n";
import { specialtyAction } from "../../actions/admin";

/** Специальности: максимумы субтестов А1–А4 (из перечня stat.ntc.tj). */
export default async function SpecialtiesPage({ searchParams }: { searchParams: Promise<{ c?: string; q?: string; e?: string }> }) {
  await requireUser(["ADMIN"]);
  const sp = await searchParams;
  const c = [1, 2, 3, 4, 5].includes(Number(sp.c)) ? Number(sp.c) : 1;
  const q = (sp.q ?? "").trim();
  const { lang } = await getT(); // названия специальностей — на языке системы
  const [clusters, specs] = await Promise.all([
    db.cluster.findMany({ orderBy: { id: "asc" }, include: { subjects: { include: { subject: true }, orderBy: { order: "asc" } } } }),
    db.specialty.findMany({
      where: { clusterId: c, ...(q ? { OR: [{ nameTg: { contains: q } }, { nameRu: { contains: q } }] } : {}) },
      orderBy: lang === "ru" ? [{ nameRu: "asc" }] : [{ nameTg: "asc" }],
    }),
  ]);
  const cluster = clusters.find((x) => x.id === c)!;
  // Названия субтестов А1..А4 (в кластере 3 у А3 два варианта: адабиёти тоҷик / русский язык и литература)
  const slot = [1, 2, 3, 4].map((o) => cluster.subjects.filter((x) => x.order === o).map((x) => x.subject.nameRu).join(" / "));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Максимум баллов каждого субтеста зависит от основной дисциплины специальности (п. 202 Порядка ЦВЭ), сумма — {FULL_EXAM.maxScore}.
        Перечень загружен из stat.ntc.tj (ИМД-2023). Ученик выбирает специальность в разделе «Экзамен», и его балл считается по её максимумам.
      </p>
      {sp.e && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">Проверьте поля: название, максимумы А1–А4 — целые числа с суммой {FULL_EXAM.maxScore}.</p>}

      <nav className="flex flex-wrap gap-1">
        {clusters.map((x) => (
          <Link key={x.id} href={`/admin/specialties?c=${x.id}`} className={`rounded-xl border px-3 py-1.5 text-sm ${x.id === c ? "border-primary bg-primary text-white" : "border-line bg-card"}`}>
            Кластер {x.id}
          </Link>
        ))}
      </nav>

      <form className="flex gap-2">
        <input type="hidden" name="c" value={c} />
        <input name="q" defaultValue={q} placeholder="Поиск по названию" className="input" />
        <button className="btn">Найти</button>
      </form>

      <details className="card">
        <summary className="cursor-pointer font-medium">Добавить специальность вручную</summary>
        <form action={specialtyAction} className="mt-3 grid gap-2 sm:grid-cols-2">
          <input type="hidden" name="clusterId" value={c} />
          <input name="nameTg" placeholder="Номи ихтисос (тоҷ.)" className="input" required />
          <input name="nameRu" placeholder="Название (рус.), необязательно" className="input" />
          <div className="grid grid-cols-4 gap-2 sm:col-span-2">
            {slot.map((name, i) => (
              <label key={i} className="text-xs text-muted">
                А{i + 1}. {name}
                <input name={`a${i + 1}`} type="number" min="1" required className="input py-1" />
              </label>
            ))}
          </div>
          <input name="university" placeholder="Вуз, необязательно" className="input" />
          <button className="btn-primary">Добавить</button>
        </form>
      </details>

      <section className="card overflow-x-auto">
        <h2 className="h2 mb-2">Кластер {c}. {cluster.nameRu} <span className="text-sm font-normal text-muted">— {specs.length}</span></h2>
        <table className="tbl">
          <thead>
            <tr>
              <th>Специальность</th>
              {slot.map((name, i) => <th key={i} className="w-20 text-right" title={name}>А{i + 1}</th>)}
              <th />
            </tr>
          </thead>
          <tbody>
            {specs.map((s) => (
              <tr key={s.id}>
                <td>
                  {lang === "ru" ? s.nameRu : s.nameTg}
                  {(s.university || s.source === "manual") && (
                    <div className="text-xs text-muted">{[s.university, s.source === "manual" ? "вручную" : null].filter(Boolean).join(" · ")}</div>
                  )}
                </td>
                {[s.a1, s.a2, s.a3, s.a4].map((v, i) => <td key={i} className={`text-right ${v === Math.max(s.a1, s.a2, s.a3, s.a4) ? "font-semibold" : ""}`}>{v}</td>)}
                <td>
                  {s.source === "manual" && (
                    <form action={specialtyAction}>
                      <input type="hidden" name="op" value="delete" />
                      <input type="hidden" name="id" value={s.id} />
                      <button className="btn-danger py-1 text-xs">Удалить</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
