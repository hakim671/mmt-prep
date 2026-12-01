// Все настраиваемые параметры обучения в одном месте.

export const PRICE_CENTS = Number(process.env.PRICE_CENTS ?? 5000); // $50, разовый платёж

export const MASTERY = {
  window: 20,          // считаем точность по последним 20 задачам темы
  threshold: 0.8,      // нужно строго > 80% (т.е. 17 из 20)
  minHard: 10,         // из этих 20 минимум 10 средних или сложных (difficulty ≥ 2)
  timeFactor: 1.5,     // медианное время не больше 1.5 × нормы на задачу
  // Ускоренная проверка тем, которые ученик, судя по экзаменам, уже знает
  fastPrior: 0.8,      // оценка после экзаменов ≥ 0.8
  fastMinEvidence: 2,  // и тема проверялась минимум 2 задачами на экзаменах
  fastWindow: 10,
  fastThreshold: 0.85, // строго > 85% (т.е. 9 из 10)
  fastMinHard: 5,
};

export const PRACTICE = {
  pastShare: 0.75,        // 75% задач из прошлых лет ММТ, 25% сгенерированных
  reviewShare: 0.12,      // доля повторения освоенных тем
  transitionLength: 12,   // столько задач идёт плавный переход от освоенной темы к новой
  transitionStart: 0.5,   // в начале перехода 50% задач ещё по старой теме
  transitionEnd: 0.15,
  diffDownAfterWrong: 2,  // 2 ошибки подряд → сложность ниже
  diffUpAfterRight: 4,    // 4 правильных подряд → сложность выше
  reviewFailWindow: 6,
  reviewFailThreshold: 0.6, // если повторение освоенной темы < 60% → тема снова активна
  maxTimeMs: 30 * 60 * 1000,
  minTopicQuestions: 15,  // тема доступна для практики, только если в ней ≥ 15 одобренных задач
};

export const EXAM = {
  minutes: 90,          // пробный экзамен: 4 предмета за 1.5 часа
  perSubject: 12,       // 12 заданий на предмет = 48 заданий
  checkinDays: 14,      // обязательный пробный тест каждые 2 недели
  untestedPenalty: 0.9, // непроверенные темы: оценка = точность по предмету × 0.9
};

// Полный пробный ММТ (раздел «Экзамен»): формат и время настоящего экзамена.
// Число заданий по теме = её вес в субтесте (blueprint), время = время кластера (Cluster.minutes).
export const FULL_EXAM = {
  // Баллы за задание по критериям оценивания НТЦ: выбор ответа — 1, соответствие — 4, краткий ответ — 2
  points: { SINGLE: 1, MATCHING: 4, OPEN: 2 } as Record<string, number>,
  typeOrder: ["SINGLE", "MATCHING", "OPEN"],
  rankDays: 30,      // в рейтинге — последний результат ученика за 30 дней
  leaderboard: 50,   // сколько человек в таблице лидеров
  maxScore: 500,     // максимальный балл ММТ (сумма максимумов субтестов кластера)
};

// Норма времени на задачу (секунды) по типу
export const TARGET_SECONDS: Record<string, number> = { SINGLE: 90, MATCHING: 150, OPEN: 180 };

export const QTYPES = ["SINGLE", "MATCHING", "OPEN"] as const;
export type QType = (typeof QTYPES)[number];
export const ROLES = ["STUDENT", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];
export const LETTERS = ["A", "B", "C", "D"];
