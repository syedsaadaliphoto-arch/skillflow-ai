import { apiFetch } from './api';

export interface AdminStats {
  users: number;
  active_paths: number;
  completed_paths: number;
  total_modules: number;
  completed_modules: number;
  skills: number;
  careers: number;
  resources: number;
  blacklisted_resources: number;
}

export interface AdminProvider {
  name: string;
  homepage: string;
  has_credentials: boolean;
}

export interface RefreshResult {
  skill_count: number;
  providers: Record<string, { added?: number; updated?: number; errors?: number; error?: string }>;
}

export function fetchAdminStats(): Promise<AdminStats> {
  return apiFetch<AdminStats>('/admin/stats', { auth: true });
}

export function fetchProviders(): Promise<AdminProvider[]> {
  return apiFetch<AdminProvider[]>('/admin/providers');
}

export function refreshProviders(providers: string[], skillIds?: string[]): Promise<RefreshResult> {
  return apiFetch<RefreshResult>('/admin/providers/refresh', {
    method: 'POST',
    body: { providers, skill_ids: skillIds },
    auth: true,
  });
}

export function blacklistResource(resourceId: string, blacklisted: boolean): Promise<{ ok: boolean; resource_id: string; blacklisted: boolean }> {
  return apiFetch(`/admin/resources/${encodeURIComponent(resourceId)}/blacklist`, {
    method: 'PATCH',
    body: { blacklisted },
    auth: true,
  });
}
