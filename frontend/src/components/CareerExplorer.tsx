import { useMemo, useState } from 'react';
import { TrendingUp, Clock, Briefcase, ChevronRight, Star, Search } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useContent } from '../stores/ContentContext';
import { formatSalary } from '../lib/content';
import type { CareerPath, DemandLevel } from '../types/domain';

interface CareerExplorerProps {
  onNavigate: (page: string) => void;
  onSelectCareer: (careerId: string) => void;
}

const DEMAND_FILTERS: (DemandLevel | 'all')[] = ['all', 'very-high', 'high', 'moderate'];

export default function CareerExplorer({ onNavigate, onSelectCareer }: CareerExplorerProps) {
  const { t, i18n } = useTranslation();
  const { bundle } = useContent();
  const [search, setSearch] = useState('');
  const [demandFilter, setDemandFilter] = useState<DemandLevel | 'all'>('all');

  const careers = useMemo<CareerPath[]>(() => {
    if (!bundle) return [];
    const q = search.trim().toLowerCase();
    return bundle.careers.filter((c) => {
      if (demandFilter !== 'all' && c.demand !== demandFilter) return false;
      if (!q) return true;
      const skillNames = c.requiredSkills
        .map((id) => bundle.skills[id])
        .filter(Boolean)
        .map((s) => t(s.nameKey).toLowerCase());
      const haystack = [
        t(c.titleKey).toLowerCase(),
        t(c.descriptionKey).toLowerCase(),
        ...c.industryTags.map((tag) => tag.toLowerCase()),
        ...skillNames,
      ].join(' ');
      return haystack.includes(q);
    });
  }, [bundle, search, demandFilter, t]);

  const handleSelect = (id: string) => {
    onSelectCareer(id);
    onNavigate('analyze');
  };

  if (!bundle) return null;

  return (
    <div className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative">
      <div className="absolute top-20 -end-40 w-96 h-96 bg-primary-500/5 rounded-full blur-3xl" />

      <div className="text-center mb-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-card text-xs text-primary-300 mb-4">
          <Briefcase className="w-3.5 h-3.5" />
          {t('explore.badge')}
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold mb-3">
          {t('explore.title')} <span className="gradient-text">{t('explore.titleAccent')}</span>
        </h1>
        <p className="text-slate-400 max-w-lg mx-auto">{t('explore.subtitle')}</p>
      </div>

      {/* Search + Filter */}
      <div className="glass-card rounded-xl p-3 mb-8 flex flex-col md:flex-row gap-3 max-w-4xl mx-auto">
        <div className="relative flex-1">
          <Search className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('explore.search')}
            className="w-full ps-10 pe-3 py-2.5 bg-slate-800/50 border border-slate-700/50 rounded-lg text-sm text-white placeholder-slate-500 focus:border-primary-500/50 transition-colors"
          />
        </div>
        <div className="flex gap-2 overflow-x-auto">
          {DEMAND_FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setDemandFilter(f)}
              className={`px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                demandFilter === f
                  ? 'bg-primary-500/20 text-primary-300 border border-primary-500/30'
                  : 'bg-slate-800/30 text-slate-400 border border-slate-700/50 hover:border-slate-600'
              }`}
            >
              {f === 'all' ? t('explore.filter.all') : t(`demand.${f}`)}
            </button>
          ))}
        </div>
      </div>

      {careers.length === 0 ? (
        <div className="text-center py-16 text-slate-400">No matching careers — try a different keyword or filter.</div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {careers.map((career) => {
            const totalHours = career.requiredSkills.reduce(
              (sum, id) => sum + (bundle.skills[id]?.estimatedHours ?? 0),
              0,
            );
            const demandClass =
              career.demand === 'very-high'
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                : career.demand === 'high'
                  ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                  : career.demand === 'moderate'
                    ? 'bg-slate-500/10 text-slate-300 border-slate-500/20'
                    : 'bg-rose-500/10 text-rose-400 border-rose-500/20';

            return (
              <button
                key={career.id}
                className="glass-card rounded-2xl overflow-hidden group hover:border-primary-500/30 transition-all duration-300 hover:-translate-y-1 cursor-pointer text-start"
                onClick={() => handleSelect(career.id)}
              >
                <div className={`h-2 bg-gradient-to-r ${career.color}`} />

                <div className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="text-4xl">{career.icon}</div>
                    <span className={`text-xs font-medium px-2.5 py-1 rounded-full border ${demandClass}`}>
                      {t(`demand.${career.demand}`)}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-white mb-2">{t(career.titleKey)}</h3>
                  <p className="text-sm text-slate-400 mb-4 leading-relaxed line-clamp-3">{t(career.descriptionKey)}</p>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 mb-4">
                    <span className="flex items-center gap-1">
                      <TrendingUp className="w-3.5 h-3.5" />
                      {t('explore.salary', { amount: formatSalary(career, i18n.language) })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {t('explore.totalHours', { hours: totalHours })}
                    </span>
                    <span className="flex items-center gap-1">
                      <Star className="w-3.5 h-3.5" />
                      {t('explore.skillCount', { count: career.requiredSkills.length })}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {career.requiredSkills.slice(0, 6).map((id) => {
                      const skill = bundle.skills[id];
                      return skill ? (
                        <span
                          key={id}
                          className="text-xs px-2 py-0.5 rounded-md bg-slate-800/80 text-slate-300 border border-slate-700/50"
                        >
                          {t(skill.nameKey)}
                        </span>
                      ) : null;
                    })}
                    {career.requiredSkills.length > 6 && (
                      <span className="text-xs px-2 py-0.5 rounded-md bg-slate-800/40 text-slate-500 border border-slate-700/50">
                        +{career.requiredSkills.length - 6}
                      </span>
                    )}
                  </div>

                  <div className="w-full py-2.5 rounded-xl bg-white/5 border border-slate-700/50 text-sm font-medium text-slate-300 group-hover:bg-primary-500/10 group-hover:text-primary-300 group-hover:border-primary-500/30 transition-all flex items-center justify-center gap-1">
                    {t('explore.action')}
                    <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 rtl:rotate-180 transition-transform" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
