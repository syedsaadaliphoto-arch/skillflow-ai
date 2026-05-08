import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Activity, Globe2, MapPin, Flame, Sparkles, AlertCircle, Briefcase, TrendingUp,
} from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, Line, LineChart,
} from 'recharts';
import { useContent } from '../stores/ContentContext';
import {
  fetchCareers, fetchOverview, fetchSkills,
  type MarketCareer, type MarketOverview, type MarketSkill,
} from '../lib/market';

interface MarketPulseProps {
  onNavigate: (page: string) => void;
  onSelectCareer: (careerId: string) => void;
}

type Region = 'global' | 'pakistan';

const OUTLOOK_STYLES: Record<string, string> = {
  hot:     'bg-rose-500/15 text-rose-300 border-rose-500/30',
  rising:  'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  stable:  'bg-slate-500/15 text-slate-300 border-slate-500/30',
  cooling: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
};

export default function MarketPulse({ onNavigate, onSelectCareer }: MarketPulseProps) {
  const { t, i18n } = useTranslation();
  const { bundle } = useContent();
  const [overview, setOverview] = useState<MarketOverview | null>(null);
  const [careers, setCareers] = useState<MarketCareer[] | null>(null);
  const [skills, setSkills] = useState<MarketSkill[] | null>(null);
  const [region, setRegion] = useState<Region>('global');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([fetchOverview(), fetchCareers(region), fetchSkills()])
      .then(([o, c, s]) => {
        if (cancelled) return;
        setOverview(o);
        setCareers(c);
        setSkills(s);
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [region]);

  const careerNameOf = (id: string) => {
    const c = bundle?.careers.find((x) => x.id === id);
    return c ? t(c.titleKey) : id;
  };

  const skillNameOf = (id: string) => {
    const s = bundle?.skills[id];
    return s ? t(s.nameKey) : id;
  };

  const topGrowingChartData = useMemo(() => {
    if (!overview) return [];
    return overview.top_growing_careers.map((c) => ({
      name: careerNameOf(c.id),
      growth: c.growth_5y,
      demand: c.demand_index,
    }));
  }, [overview, bundle, i18n.language]);

  const trendingSkillsChartData = useMemo(() => {
    if (!overview) return [];
    return overview.top_trending_skills.map((s) => ({
      name: skillNameOf(s.id),
      trend: s.trend_12m,
    }));
  }, [overview, bundle, i18n.language]);

  const decliningSkillsData = useMemo(() => {
    if (!overview) return [];
    return overview.declining_skills.map((s) => ({
      name: skillNameOf(s.id),
      trend: s.trend_12m,
    }));
  }, [overview, bundle, i18n.language]);

  if (loading || !overview || !careers || !skills) {
    return (
      <div className="min-h-screen pt-32 px-4 text-center text-slate-400">
        <Activity className="w-10 h-10 mx-auto mb-3 animate-pulse text-primary-400" />
        {t('common.loading')}
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative">
      <div className="absolute top-20 -end-20 w-96 h-96 bg-primary-500/5 rounded-full blur-3xl" />
      <div className="absolute top-60 -start-20 w-96 h-96 bg-accent-500/5 rounded-full blur-3xl" />

      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-card text-xs text-primary-300 mb-4">
          <Activity className="w-3.5 h-3.5" />
          {t('market.badge')} · {overview.as_of}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold mb-2">
          {t('market.title')} <span className="gradient-text">{t('market.titleAccent')}</span>
        </h1>
        <p className="text-slate-400 max-w-2xl">{t('market.subtitle')}</p>

        {/* Region toggle */}
        <div className="mt-5 inline-flex rounded-lg border border-slate-700/50 bg-slate-800/50 p-0.5">
          {([
            { id: 'global',   icon: Globe2, labelKey: 'market.region.global'   },
            { id: 'pakistan', icon: MapPin, labelKey: 'market.region.pakistan' },
          ] as const).map((r) => {
            const Icon = r.icon;
            const active = region === r.id;
            return (
              <button
                key={r.id}
                onClick={() => setRegion(r.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors ${
                  active ? 'bg-primary-500/20 text-primary-300' : 'text-slate-400 hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t(r.labelKey)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Top metrics row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard icon={<Flame className="w-4 h-4 text-rose-400" />} label={t('market.metric.hottest')}
          value={careerNameOf(overview.top_growing_careers[0]?.id ?? '')}
          sub={`+${overview.top_growing_careers[0]?.growth_5y ?? 0}% / 5y`} />
        <MetricCard icon={<TrendingUp className="w-4 h-4 text-emerald-400" />} label={t('market.metric.fastest_skill')}
          value={skillNameOf(overview.top_trending_skills[0]?.id ?? '')}
          sub={`+${overview.top_trending_skills[0]?.trend_12m ?? 0}% / 12mo`} />
        <MetricCard icon={<Briefcase className="w-4 h-4 text-primary-400" />} label={t('market.metric.openings')}
          value={(careers.reduce((sum, c) => sum + c.openings, 0)).toLocaleString()}
          sub={t(`market.region.${region}`)} />
        <MetricCard icon={<Sparkles className="w-4 h-4 text-amber-400" />} label={t('market.metric.tracked')}
          value={`${overview.career_count} · ${overview.skill_count}`}
          sub={t('market.metric.tracked_sub')} />
      </div>

      {/* Charts: Top growing careers + Trending skills */}
      <div className="grid lg:grid-cols-2 gap-6 mb-8">
        <ChartCard title={t('market.chart.topCareers.title')} subtitle={t('market.chart.topCareers.subtitle')}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={topGrowingChartData} layout="vertical" margin={{ left: 12, right: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis type="number" stroke="#64748b" fontSize={11} />
              <YAxis dataKey="name" type="category" stroke="#94a3b8" fontSize={11} width={130} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(59,130,246,0.05)' }} />
              <Bar dataKey="growth" fill="#8b5cf6" radius={[0, 6, 6, 0]} name={t('market.chart.legend.growth')} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title={t('market.chart.trendingSkills.title')} subtitle={t('market.chart.trendingSkills.subtitle')}>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={trendingSkillsChartData} margin={{ left: 12, right: 12, bottom: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} angle={-30} textAnchor="end" interval={0} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: 'rgba(59,130,246,0.05)' }} />
              <Bar dataKey="trend" fill="#3b82f6" radius={[6, 6, 0, 0]} name={t('market.chart.legend.trend')} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Career table */}
      <ChartCard title={t('market.career.title')} subtitle={t('market.career.subtitle')} noPadding>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-xs uppercase text-slate-500 border-b border-slate-700/50">
              <tr>
                <th className="text-start p-4 font-medium">{t('market.career.col.name')}</th>
                <th className="text-start p-4 font-medium hidden md:table-cell">{t('market.career.col.outlook')}</th>
                <th className="text-end p-4 font-medium">{t('market.career.col.demand')}</th>
                <th className="text-end p-4 font-medium hidden sm:table-cell">{t('market.career.col.growth')}</th>
                <th className="text-end p-4 font-medium hidden lg:table-cell">{t('market.career.col.openings')}</th>
                <th className="text-end p-4 font-medium hidden lg:table-cell">{t('market.career.col.salary_trend')}</th>
                <th className="p-4"></th>
              </tr>
            </thead>
            <tbody>
              {[...careers].sort((a, b) => b.growth_5y - a.growth_5y).map((c) => (
                <tr key={c.id} className="border-b border-slate-800/40 hover:bg-slate-800/30 transition-colors">
                  <td className="p-4 font-medium text-white">{careerNameOf(c.id)}</td>
                  <td className="p-4 hidden md:table-cell">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full border ${OUTLOOK_STYLES[c.outlook] ?? OUTLOOK_STYLES.stable}`}>
                      {t(`market.outlook.${c.outlook}`)}
                    </span>
                  </td>
                  <td className="p-4 text-end">
                    <DemandBar value={c.demand_index} />
                  </td>
                  <td className="p-4 text-end hidden sm:table-cell">
                    <span className={`font-mono ${c.growth_5y >= 30 ? 'text-emerald-400' : c.growth_5y >= 15 ? 'text-primary-400' : 'text-slate-400'}`}>
                      +{c.growth_5y}%
                    </span>
                  </td>
                  <td className="p-4 text-end hidden lg:table-cell text-slate-300 font-mono">
                    {c.openings.toLocaleString()}
                  </td>
                  <td className="p-4 hidden lg:table-cell">
                    <Sparkline data={c.salary_trend} />
                  </td>
                  <td className="p-4 text-end">
                    <button
                      onClick={() => { onSelectCareer(c.id); onNavigate('analyze'); }}
                      className="text-xs px-2.5 py-1 rounded-lg bg-primary-500/10 text-primary-300 border border-primary-500/30 hover:bg-primary-500/20 transition-colors"
                    >
                      {t('market.career.cta')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      {/* Declining skills */}
      <div className="mt-8">
        <ChartCard title={t('market.declining.title')} subtitle={t('market.declining.subtitle')}>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={decliningSkillsData} margin={{ left: 12, right: 12 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line type="monotone" dataKey="trend" stroke="#fb7185" strokeWidth={2} dot={{ fill: '#fb7185', r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
          <div className="px-5 pb-4 flex items-start gap-2 text-xs text-slate-500">
            <AlertCircle className="w-3.5 h-3.5 mt-0.5 text-amber-400 flex-shrink-0" />
            {t('market.declining.note')}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}

function MetricCard({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub: string }) {
  return (
    <div className="glass-card rounded-xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg bg-slate-800/60 flex items-center justify-center">{icon}</div>
        <span className="text-xs text-slate-500 truncate">{label}</span>
      </div>
      <div className="text-lg font-bold text-white truncate">{value}</div>
      <div className="text-xs text-slate-400 mt-1">{sub}</div>
    </div>
  );
}

function ChartCard({ title, subtitle, children, noPadding }: { title: string; subtitle?: string; children: React.ReactNode; noPadding?: boolean }) {
  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      <div className="p-5 border-b border-slate-700/40">
        <h3 className="text-sm font-bold text-white">{title}</h3>
        {subtitle && <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className={noPadding ? '' : 'p-2'}>{children}</div>
    </div>
  );
}

function DemandBar({ value }: { value: number }) {
  return (
    <div className="inline-flex items-center gap-2 min-w-[110px]">
      <div className="w-16 h-1.5 bg-slate-700/50 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full ${
            value >= 90 ? 'bg-rose-500' : value >= 75 ? 'bg-amber-500' : value >= 60 ? 'bg-primary-500' : 'bg-slate-500'
          }`}
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="text-xs font-mono text-slate-300">{value}</span>
    </div>
  );
}

function Sparkline({ data }: { data: number[] }) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 80;
  const h = 24;
  const points = data
    .map((v, i) => `${(i / (data.length - 1)) * w},${h - ((v - min) / range) * h}`)
    .join(' ');
  const trendUp = data[data.length - 1] >= data[0];
  return (
    <svg width={w} height={h} className="inline-block align-middle">
      <polyline
        points={points}
        fill="none"
        stroke={trendUp ? '#34d399' : '#fb7185'}
        strokeWidth={1.5}
      />
    </svg>
  );
}

const tooltipStyle: React.CSSProperties = {
  backgroundColor: 'rgba(15, 23, 42, 0.95)',
  border: '1px solid rgba(148, 163, 184, 0.2)',
  borderRadius: 8,
  fontSize: 12,
  color: '#e2e8f0',
};
