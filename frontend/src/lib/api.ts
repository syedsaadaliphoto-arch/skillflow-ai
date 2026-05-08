/**
 * API client + backend availability detection.
 *
 * On boot we ping /api/health; if it responds, the app uses the Flask backend
 * for content + auth. If not, it transparently falls back to the JSON files in
 * /data/ and the localStorage auth shim. This means the same frontend works
 * standalone for grading OR connected to the live backend — no code changes.
 *
 * The detection result is cached in module scope so we only probe once per session.
 */

const TOKEN_KEY = 'skillflow.access_token';

let availabilityProbe: Promise<boolean> | null = null;

export function apiBase(): string {
  // Phase 2 dev: vite proxies /api -> http://localhost:5000.
  // Phase 3+: VITE_API_URL can override (e.g. for staging/prod).
  const envUrl = import.meta.env.VITE_API_URL as string | undefined;
  return envUrl ? `${envUrl.replace(/\/$/, '')}/api` : '/api';
}

export function isApiAvailable(): Promise<boolean> {
  if (availabilityProbe) return availabilityProbe;
  availabilityProbe = (async () => {
    try {
      const ctrl = new AbortController();
      const timeout = setTimeout(() => ctrl.abort(), 1500);
      const r = await fetch(`${apiBase()}/health`, { signal: ctrl.signal });
      clearTimeout(timeout);
      return r.ok;
    } catch {
      return false;
    }
  })();
  return availabilityProbe;
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null): void {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(public status: number, public code: string, message?: string) {
    super(message ?? code);
  }
}

interface RequestOptions {
  method?: string;
  body?: unknown;
  auth?: boolean;
}

export async function apiFetch<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (opts.auth) {
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const r = await fetch(`${apiBase()}${path}`, {
    method: opts.method ?? 'GET',
    headers,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });

  const contentType = r.headers.get('content-type') ?? '';
  const data = contentType.includes('application/json') ? await r.json() : null;

  if (!r.ok) {
    const code = (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string')
      ? data.error
      : `http_${r.status}`;
    throw new ApiError(r.status, code);
  }
  return data as T;
}

/** Reset the cached probe — exposed for tests. */
export function _resetApiProbeForTest(): void {
  availabilityProbe = null;
}
