import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ShieldCheck, Users, Activity, BookOpen, AlertTriangle, RefreshCw, Server, Loader2, Search, Ban, CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../stores/AuthContext';
import { useContent } from '../stores/ContentContext';
import {
  fetchAdminStats, fetchProviders, refreshProviders, blacklistResource,
  type AdminStats, type AdminProvider, type RefreshResult,
} from '../lib/admin';
import { isApiAvailable } from '../lib/api';

interface AdminPanelProps {
  onNavigate: (page: string) => void;
}

export default function AdminPanel({ onNavigate }: AdminPanelProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { bundle } = useContent();
  const [apiUp, setApiUp] = useState<boolean | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [providers, setProviders] = useState<AdminProvider[] | null>(null);
  const [selectedProviders, setSelectedProviders] = useState<Set<string>>(new Set());
  const [refreshResult, setRefreshResult] = useState<RefreshResult | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [resourceQuery, setResourceQuery] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void isApiAvailable().then(setApiUp);
  }, []);

  useEffect(() => {
    if (!user || apiUp !== true) return;
    let cancelled = false;
    setError(null);
    Promise.all([fetchAdminStats(), fetchProviders()])
      .then(([s, p]) => {
        if (cancelled) return;
        setStats(s);
        setProviders(p);
        setSelectedProviders(new Set(p.map((x) => x.name)));
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'failed_to_load');
      });
    return () => { cancelled = true; };
  }, [user, apiUp]);

  if (!user) {
    return (
      <div className="min-h-screen pt-32 px-4 text-center">
        <div className="glass-card max-w-md mx-auto p-8 rounded-2xl">
          <ShieldCheck className="w-12 h-12 text-amber-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-white mb-2">{t('admin.signinRequired')}</h2>
          <p className="text-slate-400 text-sm mb-4">{t('admin.signinRequiredDesc')}</p>
          <button onClick={() => onNavigate('login')} className="px-4 py-2 bg-primary-500 text-white text-sm rounded-lg">{t('nav.signin')}</button>
        </div>
      </div>
    );
  }

  if (apiUp === false) {
    return (
      <div className="min-h-screen pt-32 px-4 text-center">
        <div className="glass-card max-w-md mx-auto p-8 rounded-2xl">
          <Server className="w-12 h-12 text-amber-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-white mb-2">{t('admin.apiOfflineTitle')}</h2>
          <p className="text-slate-400 text-sm">{t('admin.apiOfflineDesc')}</p>
        </div>
      </div>
    );
  }

  const handleRefresh = async () => {
    setRefreshing(true);
    setRefreshResult(null);
    setError(null);
    try {
      const result = await refreshProviders([...selectedProviders]);
      setRefreshResult(result);
      // Refetch stats to reflect new resources.
      setStats(await fetchAdminStats());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'refresh_failed');
    } finally {
      setRefreshing(false);
    }
  };

  const filteredResources = bundle?.resources.filter((r) =>
    r.title.toLowerCase().includes(resourceQuery.toLowerCase()) ||
    r.skillId.toLowerCase().includes(resourceQuery.toLowerCase()),
  ).slice(0, 12) ?? [];

  const handleToggleBlacklist = async (id: string) => {
    try {
      await blacklistResource(id, true);
      setStats(await fetchAdminStats());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'blacklist_failed');
    }
  };

  return (
    <div className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-card text-xs text-primary-300 mb-4">
          <ShieldCheck className="w-3.5 h-3.5" />
          {t('admin.badge')}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold mb-2">
          {t('admin.title')} <span className="gradient-text">{t('admin.titleAccent')}</span>
        </h1>
        <p className="text-slate-400 text-sm">{t('admin.subtitle')}</p>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg mb-6 text-rose-400 text-sm">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      {/* Stats grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard icon={<Users className="w-4 h-4 text-primary-400" />} label={t('admin.stat.users')} value={stats?.users ?? '—'} />
        <StatCard icon={<Activity className="w-4 h-4 text-amber-400" />} label={t('admin.stat.activePaths')} value={stats?.active_paths ?? '—'} />
        <StatCard icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />} label={t('admin.stat.completedModules')} value={`${stats?.completed_modules ?? 0} / ${stats?.total_modules ?? 0}`} />
        <StatCard icon={<BookOpen className="w-4 h-4 text-accent-400" />} label={t('admin.stat.resources')} value={`${stats?.resources ?? 0}`} sub={t('admin.stat.blacklisted', { n: stats?.blacklisted_resources ?? 0 })} />
      </div>

      {/* Provider refresh */}
      <div className="glass-card rounded-2xl p-5 mb-6">
        <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
          <RefreshCw className="w-4 h-4 text-primary-400" />
          {t('admin.providers.title')}
        </h2>
        <p className="text-sm text-slate-400 mb-4">{t('admin.providers.subtitle')}</p>

        <div className="flex flex-wrap gap-2 mb-4">
          {providers?.map((p) => (
            <button
              key={p.name}
              onClick={() => {
                const next = new Set(selectedProviders);
                if (next.has(p.name)) next.delete(p.name);
                else next.add(p.name);
                setSelectedProviders(next);
              }}
              className={`px-3 py-1.5 rounded-full text-xs border transition-colors flex items-center gap-1.5 ${
                selectedProviders.has(p.name)
                  ? 'bg-primary-500/20 text-primary-200 border-primary-500/40'
                  : 'bg-slate-800/40 text-slate-400 border-slate-700/40 hover:border-slate-600'
              }`}
            >
              {p.has_credentials ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <AlertTriangle className="w-3 h-3 text-amber-400" />}
              {p.name}
              <span className="text-[10px] text-slate-500">
                {p.has_credentials ? t('admin.providers.hasCreds') : t('admin.providers.mock')}
              </span>
            </button>
          ))}
        </div>

        <button
          onClick={handleRefresh}
          disabled={refreshing || selectedProviders.size === 0}
          className="px-5 py-2.5 bg-gradient-to-r from-primary-500 to-accent-500 text-white text-sm font-semibold rounded-lg flex items-center gap-2 disabled:opacity-40"
        >
          {refreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
          {t('admin.providers.runRefresh')}
        </button>

        {refreshResult && (
          <div className="mt-4 rounded-xl bg-slate-800/50 border border-slate-700/50 p-4">
            <p className="text-xs text-slate-400 mb-2">
              {t('admin.providers.processed', { n: refreshResult.skill_count })}
            </p>
            <div className="space-y-1 text-sm">
              {Object.entries(refreshResult.providers).map(([name, summary]) => (
                <div key={name} className="flex items-center gap-2 font-mono text-xs">
                  <span className="text-white w-24">{name}</span>
                  <span className="text-emerald-400">+{summary.added ?? 0}</span>
                  <span className="text-slate-500">|</span>
                  <span className="text-primary-400">↻{summary.updated ?? 0}</span>
                  {summary.errors ? <span className="text-rose-400">⚠ {summary.errors}</span> : null}
                  {summary.error && <span className="text-rose-400 text-[10px]">{summary.error}</span>}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Resource blacklist */}
      <div className="glass-card rounded-2xl p-5">
        <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2">
          <Ban className="w-4 h-4 text-rose-400" />
          {t('admin.resources.title')}
        </h2>
        <p className="text-sm text-slate-400 mb-4">{t('admin.resources.subtitle')}</p>

        <div className="relative mb-4">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={resourceQuery}
            onChange={(e) => setResourceQuery(e.target.value)}
            placeholder={t('admin.resources.search')}
            className="w-full ps-10 pe-3 py-2.5 bg-slate-800/50 border border-slate-700/50 rounded-lg text-sm text-white placeholder-slate-500 focus:border-primary-500/50 transition-colors"
          />
        </div>

        <div className="space-y-2">
          {filteredResources.length === 0 ? (
            <p className="text-xs text-slate-500 italic">{t('admin.resources.noMatches')}</p>
          ) : (
            filteredResources.map((r) => (
              <div key={r.id} className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/40 border border-slate-700/40">
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-white truncate">{r.title}</div>
                  <div className="text-[11px] text-slate-500 flex items-center gap-2">
                    <span>{r.skillId}</span>
                    <span>·</span>
                    <span className="capitalize">{r.provider}</span>
                    <span>·</span>
                    <span className="uppercase">{r.language}</span>
                  </div>
                </div>
                <button
                  onClick={() => handleToggleBlacklist(r.id)}
                  className="text-xs px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-300 border border-rose-500/30 hover:bg-rose-500/20 transition-colors flex items-center gap-1"
                >
                  <Ban className="w-3 h-3" />
                  {t('admin.resources.blacklist')}
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: number | string; sub?: string }) {
  return (
    <div className="glass-card rounded-xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg bg-slate-800/60 flex items-center justify-center">{icon}</div>
        <span className="text-xs text-slate-500">{label}</span>
      </div>
      <div className="text-2xl font-bold text-white">{value}</div>
      {sub && <div className="text-xs text-slate-400 mt-1">{sub}</div>}
    </div>
  );
}
