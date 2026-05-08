/**
 * Career-counselor engine — TypeScript mirror of backend/chatbot/counselor.py.
 *
 * Used as a fallback when the Flask /api/chat endpoint isn't reachable. The
 * scoring model is identical so users see the same recommendations either way.
 */

import { apiBase, isApiAvailable } from './api';

export interface CounselorOption {
  id: string;
  labelKey: string;
  tags: Record<string, number>;
}

export interface CounselorQuestion {
  id: string;
  type: 'single' | 'multi';
  promptKey: string;
  max_selections?: number;
  options: CounselorOption[];
}

export interface CounselorConfig {
  questions: CounselorQuestion[];
  career_affinities: Record<string, Record<string, number>>;
}

export interface CounselorRecommendation {
  career_id: string;
  score: number;
  match_percent: number;
  matching_tags: string[];
}

export type CounselorStep =
  | { type: 'question'; question: CounselorQuestion }
  | {
      type: 'recommendations';
      recommendations: CounselorRecommendation[];
      tag_profile: Record<string, number>;
    };

const TOP_N = 3;

let configPromise: Promise<CounselorConfig> | null = null;

export function loadCounselorConfig(): Promise<CounselorConfig> {
  if (configPromise) return configPromise;
  configPromise = (async () => {
    if (await isApiAvailable()) {
      try {
        const r = await fetch(`${apiBase()}/chat/config`);
        if (r.ok) return (await r.json()) as CounselorConfig;
      } catch {
        /* fall through */
      }
    }
    const r = await fetch('/data/counselor.json');
    if (!r.ok) throw new Error('Failed to load counselor config');
    return (await r.json()) as CounselorConfig;
  })();
  return configPromise;
}

export type Answers = Record<string, string | string[]>;

function accumulateTags(config: CounselorConfig, answers: Answers): Record<string, number> {
  const tagScores: Record<string, number> = {};
  const byId = new Map(config.questions.map((q) => [q.id, q]));
  for (const [questionId, answer] of Object.entries(answers)) {
    const question = byId.get(questionId);
    if (!question) continue;
    const selectedIds = Array.isArray(answer) ? answer : [answer];
    for (const selected of selectedIds) {
      const opt = question.options.find((o) => o.id === selected);
      if (!opt) continue;
      for (const [tag, weight] of Object.entries(opt.tags)) {
        tagScores[tag] = (tagScores[tag] ?? 0) + weight;
      }
    }
  }
  return tagScores;
}

function rankCareers(
  config: CounselorConfig,
  tagScores: Record<string, number>,
): { career_id: string; score: number; matching_tags: string[] }[] {
  const out: { career_id: string; score: number; matching_tags: string[] }[] = [];
  for (const [careerId, weights] of Object.entries(config.career_affinities)) {
    let score = 0;
    const contributing: { tag: string; contribution: number }[] = [];
    for (const [tag, weight] of Object.entries(weights)) {
      const userSignal = tagScores[tag];
      if (userSignal) {
        const contribution = userSignal * weight;
        score += contribution;
        contributing.push({ tag, contribution });
      }
    }
    contributing.sort((a, b) => b.contribution - a.contribution);
    out.push({
      career_id: careerId,
      score,
      matching_tags: contributing.slice(0, 3).map((c) => c.tag),
    });
  }
  out.sort((a, b) => b.score - a.score);
  return out;
}

/**
 * Compute the next chat step locally — used as a fallback when the API is down.
 */
export function nextStep(config: CounselorConfig, answers: Answers): CounselorStep {
  for (const question of config.questions) {
    if (!(question.id in answers)) {
      return { type: 'question', question };
    }
  }
  const tagProfile = accumulateTags(config, answers);
  const ranked = rankCareers(config, tagProfile).slice(0, TOP_N);
  const max = ranked[0]?.score || 1;
  const recommendations: CounselorRecommendation[] = ranked.map((r) => ({
    career_id: r.career_id,
    score: Math.round(r.score * 1000) / 1000,
    match_percent: Math.round((r.score / max) * 1000) / 10,
    matching_tags: r.matching_tags,
  }));
  return { type: 'recommendations', recommendations, tag_profile: tagProfile };
}

/**
 * Public entry: try the API first, fall back to the local engine.
 */
export async function nextStepAuto(answers: Answers): Promise<CounselorStep> {
  if (await isApiAvailable()) {
    try {
      const r = await fetch(`${apiBase()}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers }),
      });
      if (r.ok) return (await r.json()) as CounselorStep;
    } catch {
      /* fall through */
    }
  }
  const config = await loadCounselorConfig();
  return nextStep(config, answers);
}
