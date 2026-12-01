// Удаление пользователей с сохранением банка задач.
//
//   npx tsx scripts/reset_users.ts                  — показать, что будет удалено (ничего не удаляет)
//   npx tsx scripts/reset_users.ts --yes            — удалить учеников (админы остаются)
//   npx tsx scripts/reset_users.ts --yes --all      — удалить вообще всех, включая админов
//                                                     (потом npm run db:seed снова создаст админа)
//
// Вместе с пользователями удаляются их ответы, экзамены, прогресс по темам и платежи
// (в схеме для всего этого стоит onDelete: Cascade). Задачи, темы и картинки не трогаются.
import { db } from "../src/lib/db";

//   npx tsx scripts/reset_users.ts --phone 992901234567 [--yes]   — только один пользователь по номеру телефона
async function main() {
  const all = process.argv.includes("--all");
  const yes = process.argv.includes("--yes");
  const pi = process.argv.indexOf("--phone");
  const phone = pi >= 0 ? process.argv[pi + 1]?.replace(/\D/g, "") : undefined;
  if (pi >= 0 && !phone) throw new Error("Укажите номер: --phone 992901234567");
  const where = phone ? { phone } : all ? {} : { role: "STUDENT" };
  if (phone && !(await db.user.findUnique({ where: { phone } }))) {
    console.log(`Пользователь с номером +${phone} не найден`);
    return;
  }

  const [users, attempts, exams, payments] = await Promise.all([
    db.user.groupBy({ by: ["role"], where, _count: { _all: true } }),
    db.attempt.count({ where: { user: where } }),
    db.exam.count({ where: { user: where } }),
    db.payment.count({ where: { user: where } }),
  ]);
  console.log("Будет удалено:");
  for (const u of users) console.log(`  ${u.role}: ${u._count._all}`);
  console.log(`  ответов: ${attempts}, экзаменов: ${exams}, платежей: ${payments}`);

  if (!yes) {
    console.log("\nНичего не удалено. Чтобы удалить, добавьте --yes");
    return;
  }
  const r = await db.user.deleteMany({ where });
  console.log(`\nУдалено пользователей: ${r.count}. Банк задач сохранён.`);
}

main().finally(() => db.$disconnect());
