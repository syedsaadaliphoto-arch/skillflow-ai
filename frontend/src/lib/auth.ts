/**
 * Auth service: tries Flask /api/auth/* first; falls back to a localStorage
 * shim if the backend isn't reachable. The shim uses crypto.subtle SHA-256 so
 * plaintext passwords never sit in localStorage; the backend uses bcrypt + JWT.
 *
 * Storage keys (shim only):
 *   skillflow.users   — array of stored accounts
 *   skillflow.session — currently signed-in user id
 *   skillflow.access_token — JWT (also used by the API path)
 */

import type { UserProfile, Language } from '../types/domain';
import { ApiError, apiFetch, getToken, isApiAvailable, setToken } from './api';

const USERS_KEY = 'skillflow.users';
const SESSION_KEY = 'skillflow.session';

interface StoredUser extends UserProfile {
  passwordHash: string;
}

interface ApiUser {
  id: string;
  name: string;
  email: string;
  preferred_language: Language;
  target_career_id?: string | null;
  known_skill_ids?: string[];
  created_at?: string | null;
}

function fromApiUser(u: ApiUser): UserProfile {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    preferredLanguage: u.preferred_language,
    targetCareerId: u.target_career_id ?? undefined,
    knownSkillIds: u.known_skill_ids ?? [],
    createdAt: u.created_at ?? new Date().toISOString(),
  };
}

// ─── localStorage shim ──────────────────────────────────────────────────────

function readUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as StoredUser[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(users: StoredUser[]): void {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(`skillflow.salt::${password}`);
  const buffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function stripHash(u: StoredUser): UserProfile {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { passwordHash: _ph, ...profile } = u;
  return profile;
}

async function shimRegister(name: string, email: string, password: string, lang: Language): Promise<UserProfile> {
  const users = readUsers();
  const normalised = email.trim().toLowerCase();
  if (users.some((u) => u.email === normalised)) throw new Error('USER_EXISTS');
  const passwordHash = await hashPassword(password);
  const user: StoredUser = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: normalised,
    preferredLanguage: lang,
    knownSkillIds: [],
    createdAt: new Date().toISOString(),
    passwordHash,
  };
  users.push(user);
  writeUsers(users);
  localStorage.setItem(SESSION_KEY, user.id);
  return stripHash(user);
}

async function shimLogin(email: string, password: string): Promise<UserProfile> {
  const users = readUsers();
  const normalised = email.trim().toLowerCase();
  const user = users.find((u) => u.email === normalised);
  const passwordHash = await hashPassword(password);
  if (!user || user.passwordHash !== passwordHash) throw new Error('INVALID_CREDENTIALS');
  localStorage.setItem(SESSION_KEY, user.id);
  return stripHash(user);
}

function shimCurrentUser(): UserProfile | null {
  const id = localStorage.getItem(SESSION_KEY);
  if (!id) return null;
  const u = readUsers().find((x) => x.id === id);
  return u ? stripHash(u) : null;
}

function shimUpdate(patch: Partial<UserProfile>): UserProfile | null {
  const id = localStorage.getItem(SESSION_KEY);
  if (!id) return null;
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  users[idx] = { ...users[idx], ...patch };
  writeUsers(users);
  return stripHash(users[idx]);
}

// ─── public API (auto-routes to backend or shim) ───────────────────────────

function mapApiError(err: unknown): never {
  if (err instanceof ApiError) {
    if (err.code === 'invalid_credentials') throw new Error('INVALID_CREDENTIALS');
    if (err.code === 'user_exists') throw new Error('USER_EXISTS');
    throw new Error(err.code.toUpperCase());
  }
  throw err;
}

export async function register(
  name: string,
  email: string,
  password: string,
  preferredLanguage: Language,
): Promise<UserProfile> {
  if (await isApiAvailable()) {
    try {
      const data = await apiFetch<{ access_token: string; user: ApiUser }>('/auth/register', {
        method: 'POST',
        body: { name, email, password, preferred_language: preferredLanguage },
      });
      setToken(data.access_token);
      return fromApiUser(data.user);
    } catch (err) {
      mapApiError(err);
    }
  }
  return shimRegister(name, email, password, preferredLanguage);
}

export async function login(email: string, password: string): Promise<UserProfile> {
  if (await isApiAvailable()) {
    try {
      const data = await apiFetch<{ access_token: string; user: ApiUser }>('/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setToken(data.access_token);
      return fromApiUser(data.user);
    } catch (err) {
      mapApiError(err);
    }
  }
  return shimLogin(email, password);
}

export function logout(): void {
  setToken(null);
  localStorage.removeItem(SESSION_KEY);
}

export async function currentUser(): Promise<UserProfile | null> {
  if (getToken() && (await isApiAvailable())) {
    try {
      const data = await apiFetch<{ user: ApiUser }>('/auth/me', { auth: true });
      return fromApiUser(data.user);
    } catch {
      // Token expired or invalid — drop it and fall through.
      setToken(null);
    }
  }
  return shimCurrentUser();
}

export async function updateUser(patch: Partial<UserProfile>): Promise<UserProfile | null> {
  if (getToken() && (await isApiAvailable())) {
    try {
      const body: Record<string, unknown> = {};
      if (patch.name !== undefined) body.name = patch.name;
      if (patch.preferredLanguage !== undefined) body.preferred_language = patch.preferredLanguage;
      if (patch.targetCareerId !== undefined) body.target_career_id = patch.targetCareerId;
      if (patch.knownSkillIds !== undefined) body.known_skill_ids = patch.knownSkillIds;
      const data = await apiFetch<{ user: ApiUser }>('/auth/me', {
        method: 'PATCH',
        body,
        auth: true,
      });
      return fromApiUser(data.user);
    } catch {
      // Fall through to shim if backend update fails.
    }
  }
  return shimUpdate(patch);
}
