/**
 * Content service: loads skills, careers, and resources.
 *
 * Tries the Flask /api/content/* endpoints first; falls back to /data/*.json
 * if the backend isn't reachable. The frontend is therefore deployable as a
 * static site OR as part of the Docker stack — same code path either way.
 */

import type {
  ContentBundle,
  CareerPath,
  SkillNode,
  LearningResource,
  SkillGapResult,
  LearningModule,
  ResourceLanguage,
} from '../types/domain';
import { apiBase, isApiAvailable } from './api';

let cache: Promise<ContentBundle> | null = null;

interface ApiResource {
  id: string;
  skill_id: string;
  title: string;
  type: LearningResource['type'];
  url: string;
  provider: LearningResource['provider'];
  language: LearningResource['language'];
  quality_score: number;
  duration_minutes?: number | null;
  is_free?: boolean;
  has_certificate?: boolean;
  views?: number | null;
  rating?: number | null;
  recency_year?: number | null;
}

function fromApiResource(r: ApiResource): LearningResource {
  return {
    id: r.id,
    skillId: r.skill_id,
    title: r.title,
    type: r.type,
    url: r.url,
    provider: r.provider,
    language: r.language,
    qualityScore: r.quality_score,
    durationMinutes: r.duration_minutes ?? undefined,
    isFree: r.is_free ?? true,
    hasCertificate: r.has_certificate ?? false,
    views: r.views ?? undefined,
    rating: r.rating ?? undefined,
    recencyYear: r.recency_year ?? undefined,
  };
}

async function loadFromApi(): Promise<ContentBundle> {
  const base = apiBase();
  const [skills, careers, resourcesRaw] = await Promise.all([
    fetch(`${base}/content/skills`).then((r) => r.json() as Promise<Record<string, SkillNode>>),
    fetch(`${base}/content/careers`).then((r) => r.json() as Promise<CareerPath[]>),
    fetch(`${base}/content/resources`).then((r) => r.json() as Promise<ApiResource[]>),
  ]);
  return {
    skills,
    careers,
    resources: resourcesRaw.map(fromApiResource),
  };
}

async function loadFromJson(): Promise<ContentBundle> {
  const [skillsRes, careersRes, resourcesRes] = await Promise.all([
    fetch('/data/skills.json'),
    fetch('/data/careers.json'),
    fetch('/data/resources.json'),
  ]);
  if (!skillsRes.ok || !careersRes.ok || !resourcesRes.ok) {
    throw new Error('Failed to load content bundle');
  }
  const [skills, careers, resources] = (await Promise.all([
    skillsRes.json(),
    careersRes.json(),
    resourcesRes.json(),
  ])) as [Record<string, SkillNode>, CareerPath[], LearningResource[]];
  return { skills, careers, resources };
}

export function loadContent(): Promise<ContentBundle> {
  if (cache) return cache;
  cache = (async () => {
    if (await isApiAvailable()) {
      try {
        return await loadFromApi();
      } catch (err) {
        console.warn('API content fetch failed, falling back to static JSON.', err);
      }
    }
    return loadFromJson();
  })();
  return cache;
}

export function resourcesForSkill(
  bundle: ContentBundle,
  skillId: string,
  preferredLanguage?: ResourceLanguage,
): LearningResource[] {
  const all = bundle.resources.filter((r) => r.skillId === skillId);
  const sorted = [...all].sort((a, b) => b.qualityScore - a.qualityScore);
  if (!preferredLanguage || preferredLanguage === 'multi') return sorted;
  const tier = (r: LearningResource): number => {
    if (r.language === preferredLanguage) return 0;
    if (r.language === 'multi') return 1;
    if (r.language === 'en') return 2;
    return 3;
  };
  return sorted.sort((a, b) => tier(a) - tier(b) || b.qualityScore - a.qualityScore);
}

/**
 * Computes the skill gap and produces an ordered learning path.
 * Mirrors backend/analysis/engine.py:analyze_skill_gap so the client- and
 * server-computed roadmaps match exactly.
 */
export function analyzeSkillGap(
  bundle: ContentBundle,
  careerId: string,
  knownSkillIds: string[],
): SkillGapResult {
  const career = bundle.careers.find((c) => c.id === careerId);
  if (!career) {
    return {
      careerId,
      knownSkillIds,
      missingSkillIds: [],
      totalHours: 0,
      completionPercentage: 100,
      modules: [],
    };
  }

  const required = career.requiredSkills;
  const knownSet = new Set(knownSkillIds);
  const knownAgainstRequired = required.filter((s) => knownSet.has(s));
  const missing = required.filter((s) => !knownSet.has(s));

  const ordered: string[] = [];
  const visited = new Set<string>(knownSkillIds);
  const visit = (id: string) => {
    if (visited.has(id)) return;
    const node = bundle.skills[id];
    if (!node) return;
    for (const pre of node.prerequisites) {
      if (missing.includes(pre)) visit(pre);
    }
    if (!visited.has(id)) {
      ordered.push(id);
      visited.add(id);
    }
  };
  for (const id of missing) visit(id);

  const totalHours = ordered.reduce(
    (sum, id) => sum + (bundle.skills[id]?.estimatedHours ?? 0),
    0,
  );

  let week = 1;
  const modules: LearningModule[] = ordered.map((skillId, idx) => {
    const node = bundle.skills[skillId];
    const moduleHours = node?.estimatedHours ?? 0;
    const m: LearningModule = {
      id: `module-${idx + 1}`,
      weekNumber: week,
      skillId,
      status: idx === 0 ? 'available' : 'locked',
      resourceIds: bundle.resources
        .filter((r) => r.skillId === skillId)
        .sort((a, b) => b.qualityScore - a.qualityScore)
        .slice(0, 5)
        .map((r) => r.id),
    };
    week += Math.max(1, Math.ceil(moduleHours / 10));
    return m;
  });

  const completionPercentage =
    required.length === 0 ? 100 : Math.round((knownAgainstRequired.length / required.length) * 100);

  return {
    careerId,
    knownSkillIds: knownAgainstRequired,
    missingSkillIds: ordered,
    totalHours,
    completionPercentage,
    modules,
  };
}

export function formatSalary(career: CareerPath, locale: string): string {
  if (locale === 'ur') {
    const lakh = career.avgSalaryPKR / 100000;
    return `₨ ${lakh.toFixed(1)} لاکھ`;
  }
  return `$${career.avgSalaryUSD.toLocaleString('en-US')}`;
}
