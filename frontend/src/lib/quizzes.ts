interface QuizQuestion {
  q: string;
  options: string[];
  correct: number;
}

let cache: Promise<Record<string, QuizQuestion[]>> | null = null;

export function loadQuizzes(): Promise<Record<string, QuizQuestion[]>> {
  if (cache) return cache;
  cache = fetch('/data/quizzes.json').then((r) => {
    if (!r.ok) throw new Error('Failed to load quizzes');
    return r.json();
  });
  return cache;
}

export function pickQuestion(
  questions: Record<string, QuizQuestion[]> | null,
  skillId: string,
): QuizQuestion | null {
  if (!questions) return null;
  const list = questions[skillId];
  if (!list || list.length === 0) return null;
  return list[Math.floor(Math.random() * list.length)];
}

export type { QuizQuestion };
