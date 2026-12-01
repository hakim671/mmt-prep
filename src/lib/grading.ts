// Проверка ответов в формате ММТ.
// SINGLE: answer = индекс 0..3 (A..D)
// MATCHING: answer = [r0,r1,r2,r3] — индекс правой колонки (0..4) для A..D; частичный балл за каждую пару
// OPEN: answer = строка с целым положительным числом

export type Grade = { correct: boolean; score: number };

export function parseJSON<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

export function normalizeOpen(v: unknown) {
  return String(v ?? "").trim().replace(/\s+/g, "").replace(/^0+(?=\d)/, "");
}

export function grade(type: string, keyJson: string, given: unknown): Grade {
  const key = parseJSON<unknown>(keyJson, null);
  if (given === null || given === undefined || given === "") return { correct: false, score: 0 };
  if (type === "SINGLE") {
    const ok = Number(given) === Number(key);
    return { correct: ok, score: ok ? 1 : 0 };
  }
  if (type === "MATCHING") {
    const k = Array.isArray(key) ? key.map(Number) : [];
    const g = Array.isArray(given) ? given.map((x) => (x === null || x === "" ? -1 : Number(x))) : [];
    if (k.length === 0) return { correct: false, score: 0 };
    const hits = k.filter((v, i) => g[i] === v).length;
    return { correct: hits === k.length, score: hits / k.length };
  }
  if (type === "OPEN") {
    const ok = normalizeOpen(given) !== "" && normalizeOpen(given) === normalizeOpen(key);
    return { correct: ok, score: ok ? 1 : 0 };
  }
  return { correct: false, score: 0 };
}

/** Публичное представление вопроса (без ответа) */
export function publicQuestion(q: {
  id: string; type: string; stem: string; options: string; imageUrl: string | null; imageMode: string; difficulty: number; targetSeconds: number;
}) {
  const full = q.imageMode === "FULL" && !!q.imageUrl;
  return {
    id: q.id,
    type: q.type,
    // Для задач-картинок текст (извлечённый из PDF, с искажёнными формулами) ученику не отправляем
    stem: full ? "" : q.stem,
    options: full ? null : parseJSON<unknown>(q.options, []),
    imageUrl: q.imageUrl,
    imageMode: full ? "FULL" : "NONE",
    difficulty: q.difficulty,
    targetSeconds: q.targetSeconds,
  };
}
export type PublicQuestion = ReturnType<typeof publicQuestion>;
