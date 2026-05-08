/**
 * Gamification client.
 *
 * Tries the backend (auth required) first; falls back to a localStorage shim
 * with the same scoring logic so the badges/XP UI works offline too.
 */

import { ApiError, apiFetch, getToken, isApiAvailable } from './api';

export interface GamBadge {
  id: string;
  labelKey: string;
  descKey: string;
  earned: boolean;
}

export interface GamStats {
  xp: number;
  level: number;
  streak_days: number;
  modules_completed: number;
  perfect_quizzes: number;
  progress_percent: number;
  badges: GamBadge[];
  events: { type: string; value: number; at: string }[];
}

export type GamEventType =
  | 'daily_login'
  | 'module_started'
  | 'module_completed'
  | 'quiz_passed'
  | 'quiz_perfect'
  | 'resource_clicked'
  | 'first_module'
  | 'career_chosen';

const XP_TABLE: Record<GamEventType, number> = {
  daily_login: 10,
  module_started: 25,
  module_completed: 100,
  quiz_passed: 50,
  quiz_perfect: 75,
  resource_clicked: 5,
  first_module: 50,
  career_chosen: 20,
};

const BADGES_DEF: { id: string; labelKey: string; descKey: string; predicate: (s: ShimState) => boolean }[] = [
  { id: 'first_steps',   labelKey: 'gam.badge.first_steps.label',   descKey: 'gam.badge.first_steps.desc',   predicate: (s) => s.modules_completed >= 1 },
  { id: 'five_modules',  labelKey: 'gam.badge.five_modules.label',  descKey: 'gam.badge.five_modules.desc',  predicate: (s) => s.modules_completed >= 5 },
  { id: 'ten_modules',   labelKey: 'gam.badge.ten_modules.label',   descKey: 'gam.badge.ten_modules.desc',   predicate: (s) => s.modules_completed >= 10 },
  { id: 'perfect_score', labelKey: 'gam.badge.perfect_score.label', descKey: 'gam.badge.perfect_score.desc', predicate: (s) => s.perfect_quizzes >= 1 },
  { id: 'week_streak',   labelKey: 'gam.badge.week_streak.label',   descKey: 'gam.badge.week_streak.desc',   predicate: (s) => s.streak_days >= 7 },
  { id: 'month_streak',  labelKey: 'gam.badge.month_streak.label',  descKey: 'gam.badge.month_streak.desc',  predicate: (s) => s.streak_days >= 30 },
  { id: 'polyglot',      labelKey: 'gam.badge.polyglot.label',      descKey: 'gam.badge.polyglot.desc',      predicate: (s) => s.languages_used >= 2 },
  { id: 'explorer',      labelKey: 'gam.badge.explorer.label',      descKey: 'gam.badge.explorer.desc',      predicate: (s) => s.careers_explored >= 3 },
  { id: 'halfway',       labelKey: 'gam.badge.halfway.label',       descKey: 'gam.badge.halfway.desc',       predicate: (s) => s.progress_percent >= 50 },
  { id: 'completionist', labelKey: 'gam.badge.completionist.label', descKey: 'gam.badge.completionist.desc', predicate: (s) => s.progress_percent >= 100 },
];

interface ShimState {
  xp: number;
  streak_days: number;
  last_activity_date: string | null;
  modules_completed: number;
  perfect_quizzes: number;
  languages_used: number;
  careers_explored: number;
  progress_percent: number;
  badges: string[];
  events: { type: string; value: number; at: string }[];
}

const SHIM_KEY = 'skillflow.gamification.v1';

function readShim(): ShimState {
  try {
    const raw = localStorage.getItem(SHIM_KEY);
    if (raw) return JSON.parse(raw) as ShimState;
  } catch { /* ignore */ }
  return {
    xp: 0,
    streak_days: 0,
    last_activity_date: null,
    modules_completed: 0,
    perfect_quizzes: 0,
    languages_used: 1,
    careers_explored: 0,
    progress_percent: 0,
    badges: [],
    events: [],
  };
}

function writeShim(s: ShimState): void {
  try { localStorage.setItem(SHIM_KEY, JSON.stringify(s)); } catch { /* ignore */ }
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function levelFromXp(xp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(xp / 100)) + 1);
}

function applyShimEvent(state: ShimState, type: GamEventType, value: number, meta?: { languages_used?: number; progress_percent?: number }): ShimState {
  const today = todayIso();
  if (state.last_activity_date === null) {
    state.streak_days = 1;
  } else if (state.last_activity_date !== today) {
    const last = new Date(state.last_activity_date);
    const diff = Math.round((Date.parse(today) - last.getTime()) / 86400000);
    state.streak_days = diff === 1 ? state.streak_days + 1 : 1;
  }
  state.last_activity_date = today;

  state.xp += (XP_TABLE[type] ?? 0) * value;
  if (type === 'module_completed') state.modules_completed += value;
  if (type === 'quiz_perfect') state.perfect_quizzes += value;
  if (type === 'career_chosen') state.careers_explored += 1;
  if (meta?.languages_used !== undefined) state.languages_used = Math.max(state.languages_used, meta.languages_used);
  if (meta?.progress_percent !== undefined) state.progress_percent = meta.progress_percent;

  const earned = new Set(state.badges);
  for (const b of BADGES_DEF) if (b.predicate(state)) earned.add(b.id);
  state.badges = [...earned].sort();

  state.events = [...state.events, { type, value, at: new Date().toISOString() }].slice(-30);
  writeShim(state);
  return state;
}

function shimToPublic(state: ShimState): GamStats {
  return {
    xp: state.xp,
    level: levelFromXp(state.xp),
    streak_days: state.streak_days,
    modules_completed: state.modules_completed,
    perfect_quizzes: state.perfect_quizzes,
    progress_percent: state.progress_percent,
    badges: BADGES_DEF.map((b) => ({
      id: b.id,
      labelKey: b.labelKey,
      descKey: b.descKey,
      earned: state.badges.includes(b.id),
    })),
    events: [...state.events].reverse().slice(0, 10),
  };
}

export async function fetchStats(): Promise<GamStats> {
  if (getToken() && (await isApiAvailable())) {
    try {
      return await apiFetch<GamStats>('/gamification/me', { auth: true });
    } catch (err) {
      if (!(err instanceof ApiError) || err.status !== 401) {
        // fall through to shim
      }
    }
  }
  return shimToPublic(readShim());
}

export async function recordEvent(
  type: GamEventType,
  value = 1,
  meta?: { languages_used?: number; progress_percent?: number },
): Promise<GamStats> {
  if (getToken() && (await isApiAvailable())) {
    try {
      return await apiFetch<GamStats>('/gamification/event', {
        method: 'POST',
        body: { type, value, meta },
        auth: true,
      });
    } catch {
      /* fall through to shim */
    }
  }
  const next = applyShimEvent(readShim(), type, value, meta);
  return shimToPublic(next);
}
