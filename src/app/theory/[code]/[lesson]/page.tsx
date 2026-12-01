import { notFound, redirect } from "next/navigation";
import { requireStudent } from "@/lib/auth";
import { getT, nm, type Lang } from "@/lib/i18n";
import { studentSubjects } from "@/lib/student";
import { NO_THEORY_SUBJECTS, readCourse } from "@/lib/theory";
import { isUnlocked, topicProgress } from "@/lib/theoryProgress";
import { courseQuestions, FINAL_SIZE, type Card } from "@/lib/lessons";
import { LessonPlayer } from "@/components/LessonPlayer";

function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
}

/** Варианты ответа перемешиваются, чтобы при повторе урока не запоминать «правильная — вторая». */
function shuffleOptions(c: Card): Card {
  if (c.kind !== "quiz" || c.options.length < 2) return c;
  const order = shuffle(c.options.map((_, i) => i));
  return { ...c, options: order.map((i) => c.options[i]), correct: order.indexOf(c.correct) };
}

/** Один урок темы (/theory/<код>/<номер>) или итоговое испытание (/theory/<код>/final). */
export default async function LessonPage({ params, searchParams }: { params: Promise<{ code: string; lesson: string }>; searchParams: Promise<{ lang?: string }> }) {
  const u = await requireStudent();
  if (!u.student.clusterId) redirect("/onboarding");
  if (!u.student.paidAt) redirect("/pay");
  const { code, lesson: raw } = await params;
  const q = await searchParams;
  const { lang, t } = await getT();

  const subject = (await studentSubjects(u.student)).find((s) => s.topics.some((x) => x.code === code));
  if (!subject || NO_THEORY_SUBJECTS.has(subject.id)) notFound();
  const topic = subject.topics.find((x) => x.code === code)!;
  const want: Lang = q.lang === "ru" || q.lang === "tg" ? q.lang : lang;
  const doc = readCourse(subject.id, code, want);
  if (!doc) notFound();

  const lessons = doc.course.lessons;
  const isFinal = raw === "final";
  const n = isFinal ? 0 : Number(raw);
  if (!isFinal && (!Number.isInteger(n) || n < 1 || n > lessons.length)) notFound();
  const lq = doc.lang !== lang ? `?lang=${doc.lang}` : "";
  const progress = (await topicProgress(u.id, [code])).get(code);
  if (!isUnlocked(progress, n, lessons.length)) redirect(`/theory/${code}${lq}`);

  const cards = isFinal
    ? shuffle(courseQuestions(doc.course)).slice(0, FINAL_SIZE)
    : lessons[n - 1].cards;

  return (
    <LessonPlayer
      code={code}
      lesson={n}
      lessonLang={doc.lang}
      title={isFinal ? `🏆 ${t.finalTest}` : `${t.lessonWord} ${n}. ${lessons[n - 1].title}`}
      topicName={nm(topic, doc.lang)}
      cards={cards.map(shuffleOptions)}
      pathHref={`/theory/${code}${lq}`}
      nextHref={isFinal ? `/practice/${subject.id}` : n < lessons.length ? `/theory/${code}/${n + 1}${lq}` : `/theory/${code}/final${lq}`}
      nextLabel={isFinal ? t.goPractice : n < lessons.length ? t.nextLesson : t.finalTest}
      t={t}
    />
  );
}
