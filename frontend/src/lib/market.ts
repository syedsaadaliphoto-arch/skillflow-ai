/**
 * Market trends service.
 * Tries the /api/market/* endpoints first, falls back to the static
 * marketTrends.json so the page works without a backend.
 */

import { apiBase, isApiAvailable } from './api';

export interface MarketCareer {
  id: string;
  demand_index: number;
  growth_5y: number;
  openings: number;
  salary_trend: number[];
  remote_friendly: number;
  outlook: 'hot' | 'rising' | 'stable' | 'cooling' | string;
}

export interface MarketSkill {
  id: string;
  demand_index: number;
  trend_12m: number;
}

export interface MarketOverview {
  as_of: string;
  career_count: number;
  skill_count: number;
  top_growing_careers: { id: string; growth_5y: number; demand_index: number; outlook: string }[];
  top_trending_skills: MarketSkill[];
  declining_skills: MarketSkill[];
}

interface RawMarketDoc {
  as_of: string;
  careers: Record<string, {
    demand_index: number;
    growth_5y: number;
    openings_global: number;
    openings_pk: number;
    salary_trend: number[];
    remote_friendly: number;
    outlook: string;
  }>;
  skills: Record<string, MarketSkill>;
}

let cachedRaw: Promise<RawMarketDoc> | null = null;

async function loadRaw(): Promise<RawMarketDoc> {
  if (!cachedRaw) {
    cachedRaw = (async () => {
      const r = await fetch('/data/marketTrends.json');
      if (!r.ok) throw new Error('Failed to load market trends');
      return r.json() as Promise<RawMarketDoc>;
    })();
  }
  return cachedRaw;
}

function deriveOverview(raw: RawMarketDoc): MarketOverview {
  const skillEntries = Object.entries(raw.skills).map(([id, s]) => ({ ...s, id }));
  const careerEntries = Object.entries(raw.careers).map(([id, c]) => ({
    id,
    growth_5y: c.growth_5y,
    demand_index: c.demand_index,
    outlook: c.outlook,
  }));

  return {
    as_of: raw.as_of,
    career_count: careerEntries.length,
    skill_count: skillEntries.length,
    top_growing_careers: [...careerEntries].sort((a, b) => b.growth_5y - a.growth_5y).slice(0, 5),
    top_trending_skills: [...skillEntries].sort((a, b) => b.trend_12m - a.trend_12m).slice(0, 8),
    declining_skills: [...skillEntries].sort((a, b) => a.trend_12m - b.trend_12m).slice(0, 5),
  };
}

export async function fetchOverview(): Promise<MarketOverview> {
  if (await isApiAvailable()) {
    try {
      const r = await fetch(`${apiBase()}/market/overview`);
      if (r.ok) return r.json();
    } catch { /* fall through */ }
  }
  const raw = await loadRaw();
  return deriveOverview(raw);
}

export async function fetchCareers(region: 'global' | 'pakistan' = 'global'): Promise<MarketCareer[]> {
  if (await isApiAvailable()) {
    try {
      const r = await fetch(`${apiBase()}/market/careers?region=${region}`);
      if (r.ok) return r.json();
    } catch { /* fall through */ }
  }
  const raw = await loadRaw();
  return Object.entries(raw.careers).map(([id, c]) => ({
    id,
    demand_index: c.demand_index,
    growth_5y: c.growth_5y,
    openings: region === 'pakistan' ? c.openings_pk : c.openings_global,
    salary_trend: c.salary_trend,
    remote_friendly: c.remote_friendly,
    outlook: c.outlook,
  }));
}

export async function fetchSkills(): Promise<MarketSkill[]> {
  if (await isApiAvailable()) {
    try {
      const r = await fetch(`${apiBase()}/market/skills`);
      if (r.ok) return r.json();
    } catch { /* fall through */ }
  }
  const raw = await loadRaw();
  return Object.entries(raw.skills)
    .map(([id, s]) => ({ ...s, id }))
    .sort((a, b) => b.demand_index - a.demand_index);
}
