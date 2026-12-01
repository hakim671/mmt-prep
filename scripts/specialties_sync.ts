// Синхронизация перечня специальностей (максимумы субтестов А1–А4) с базой.
// Источник: data/ntc_subtests_2023.json (stat.ntc.tj) + перевод data/specialty_names_ru.json.
// - из названий убираются аббревиатуры филиалов вузов: «(ФМДМТваДДБ)», «(ИМТӮ)» и т. п.;
// - одинаковые специальности (одно и то же русское название в кластере) объединяются в одну;
//   если у них разные максимумы — берётся самая частая раскладка кластера;
// - лишние записи удаляются, выбор учеников переносится на оставшуюся.
// Вызывается из prisma/seed.ts. Отдельно: npx tsx scripts/specialties_sync.ts
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

type Row = { cluster: number; name: string; max: number[]; codes: string[] };

/** Аббревиатура в скобках без пробелов, минимум 3 заглавные буквы подряд: «(ФМТРТДИ)», «(ФМДМТваДДБ)». */
const ABBR = /\s*\((?=[^)\s]*[А-ЯЁӮҲҶҚҒӢ]{3})[^)\s]+\)/g;
export const cleanName = (s: string) => s.replace(ABBR, "").replace(/\s+/g, " ").trim();

export async function syncSpecialties(db: PrismaClient) {
  const root = process.cwd();
  const file = path.join(root, "data", "ntc_subtests_2023.json");
  if (!fs.existsSync(file)) return;
  const rows = (JSON.parse(fs.readFileSync(file, "utf8")) as { specialties: Row[] }).specialties;
  const ruFile = path.join(root, "data", "specialty_names_ru.json");
  const ru: Record<string, string> = fs.existsSync(ruFile) ? JSON.parse(fs.readFileSync(ruFile, "utf8")) : {};
  const ruOf = (tg: string) => cleanName(ru[tg] ?? tg);

  // Самая частая раскладка в каждом кластере
  const freq = new Map<number, Map<string, number>>();
  for (const r of rows) {
    const m = freq.get(r.cluster) ?? new Map<string, number>();
    m.set(r.max.join(","), (m.get(r.max.join(",")) ?? 0) + 1);
    freq.set(r.cluster, m);
  }
  const rank = (cluster: number, max: number[]) => freq.get(cluster)?.get(max.join(",")) ?? 0;

  // Группы одинаковых специальностей: кластер + русское название без аббревиатур
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    const key = `${r.cluster}|${ruOf(r.name)}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }

  const keep = new Map<string, string>(); // ключ группы → id записи в базе
  for (const [key, list] of groups) {
    const best = [...list].sort((a, b) => rank(b.cluster, b.max) - rank(a.cluster, a.max) || b.codes.length - a.codes.length)[0];
    const [a1, a2, a3, a4] = best.max;
    const nameTg = cleanName(best.name);
    const rec = await db.specialty.upsert({
      where: { clusterId_nameTg_a1_a2_a3_a4: { clusterId: best.cluster, nameTg, a1, a2, a3, a4 } },
      create: { clusterId: best.cluster, nameTg, nameRu: ruOf(best.name), a1, a2, a3, a4, source: "ntc2023" },
      update: { nameRu: ruOf(best.name), source: "ntc2023" },
    });
    keep.set(key, rec.id);
  }

  // Остальные записи перечня: переносим выбор учеников, затем удаляем
  const kept = new Set(keep.values());
  const stale = await db.specialty.findMany({ where: { source: "ntc2023", id: { notIn: [...kept] } } });
  for (const s of stale) {
    const target = keep.get(`${s.clusterId}|${cleanName(s.nameRu)}`) ?? keep.get(`${s.clusterId}|${ruOf(s.nameTg)}`);
    if (target) await db.studentProfile.updateMany({ where: { targetSpecialtyId: s.id }, data: { targetSpecialtyId: target } });
    await db.specialty.delete({ where: { id: s.id } });
  }
  console.log(`Специальностей: ${kept.size} (удалено повторов: ${stale.length})`);
}

if (process.argv[1] && path.basename(process.argv[1]).startsWith("specialties_sync")) {
  const db = new PrismaClient();
  syncSpecialties(db).finally(() => db.$disconnect());
}
