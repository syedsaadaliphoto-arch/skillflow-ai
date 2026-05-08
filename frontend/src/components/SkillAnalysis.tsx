import { useMemo, useState } from 'react';
import { Brain, ChevronRight, CheckCircle2, Circle, Sparkles, AlertTriangle, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useContent } from '../stores/ContentContext';
import { useAuth } from '../stores/AuthContext';
import { analyzeSkillGap } from '../lib/content';
import type { SkillGapResult, SkillNode } from '../types/domain';

interface SkillAnalysisProps {
  onNavigate: (page: string) => void;
  selectedCareer: string;
  onSelectCareer: (id: string) => void;
  onAnalysisComplete: (result: SkillGapResult) => void;
}

type Step = 'select-career' | 'select-skills' | 'analyzing' | 'results';

export default function SkillAnalysis({
  onNavigate,
  selectedCareer,
  onSelectCareer,
  onAnalysisComplete,
}: SkillAnalysisProps) {
  const { t } = useTranslation();
  const { bundle } = useContent();
  const { user, patchUser } = useAuth();
  const [step, setStep] = useState<Step>(selectedCareer ? 'select-skills' : 'select-career');
  const [selectedSkills, setSelectedSkills] = useState<string[]>(user?.knownSkillIds ?? []);
  const [result, setResult] = useState<SkillGapResult | null>(null);

  const career = useMemo(
    () => bundle?.careers.find((c) => c.id === selectedCareer),
    [bundle, selectedCareer],
  );
  const skillsByCategory = useMemo(() => {
    if (!bundle) return new Map<string, SkillNode[]>();
    const map = new Map<string, SkillNode[]>();
    for (const skill of Object.values(bundle.skills)) {
      const list = map.get(skill.category) ?? [];
      list.push(skill);
      map.set(skill.category, list);
    }
    for (const list of map.values()) list.sort((a, b) => t(a.nameKey).localeCompare(t(b.nameKey)));
    return map;
  }, [bundle, t]);

  if (!bundle) return null;

  const handleCareerSelect = (id: string) => {
    onSelectCareer(id);
    setStep('select-skills');
  };

  const toggleSkill = (skillId: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skillId) ? prev.filter((s) => s !== skillId) : [...prev, skillId],
    );
  };

  const handleAnalyze = () => {
    setStep('analyzing');
    setTimeout(() => {
      const gap = analyzeSkillGap(bundle, selectedCareer, selectedSkills);
      setResult(gap);
      onAnalysisComplete(gap);
      void patchUser({ knownSkillIds: selectedSkills, targetCareerId: selectedCareer });
      setStep('results');
    }, 1500);
  };

  return (
    <div className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto relative">
      <div className="absolute top-20 start-0 w-96 h-96 bg-accent-500/5 rounded-full blur-3xl" />

      {/* Progress Steps */}
      <div className="flex items-center justify-center gap-2 mb-10">
        {[
          { id: 'select-career', label: t('analysis.steps.career') },
          { id: 'select-skills', label: t('analysis.steps.skills') },
          { id: 'results', label: t('analysis.steps.results') },
        ].map((s, i, arr) => {
          const order = ['select-career', 'select-skills', 'results'];
          const currentIndex = order.indexOf(step === 'analyzing' ? 'results' : step);
          const isActive = i <= currentIndex;
          return (
            <div key={s.id} className="flex items-center gap-2">
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  isActive ? 'bg-primary-500/20 text-primary-300' : 'bg-slate-800/50 text-slate-500'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${
                    isActive ? 'bg-primary-500 text-white' : 'bg-slate-700 text-slate-400'
                  }`}
                >
                  {i + 1}
                </span>
                <span className="hidden sm:inline">{s.label}</span>
              </div>
              {i < arr.length - 1 && (
                <ChevronRight className={`w-4 h-4 rtl:rotate-180 ${isActive ? 'text-primary-500' : 'text-slate-700'}`} />
              )}
            </div>
          );
        })}
      </div>

      {step === 'select-career' && (
        <div>
          <div className="text-center mb-8">
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">
              {t('analysis.career.title')} <span className="gradient-text">{t('analysis.career.titleAccent')}</span>
            </h1>
            <p className="text-slate-400 text-sm">{t('analysis.career.subtitle')}</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {bundle.careers.map((c) => (
              <button
                key={c.id}
                onClick={() => handleCareerSelect(c.id)}
                className={`glass-card rounded-xl p-5 text-start hover:border-primary-500/30 transition-all duration-200 hover:-translate-y-0.5 ${
                  selectedCareer === c.id ? 'border-primary-500/50 bg-primary-500/5' : ''
                }`}
              >
                <div className="text-3xl mb-2">{c.icon}</div>
                <h3 className="font-bold text-white mb-1">{t(c.titleKey)}</h3>
                <p className="text-xs text-slate-400">
                  {t('explore.skillCount', { count: c.requiredSkills.length })}
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 'select-skills' && career && (
        <div>
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass-card text-xs text-primary-300 mb-3">
              <span>{career.icon}</span> {t(career.titleKey)}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">
              {t('analysis.skills.title')} <span className="gradient-text">{t('analysis.skills.titleAccent')}</span>
            </h1>
            <p className="text-slate-400 text-sm max-w-md mx-auto">{t('analysis.skills.subtitle')}</p>
          </div>

          <div className="glass-card rounded-xl p-4 mb-6">
            <p className="text-xs font-mono text-slate-500 mb-2">
              {t('analysis.skills.requiredFor', { career: t(career.titleKey).toUpperCase() })}
            </p>
            <div className="flex flex-wrap gap-2">
              {career.requiredSkills.map((id) => {
                const skill = bundle.skills[id];
                if (!skill) return null;
                const isSelected = selectedSkills.includes(id);
                return (
                  <span
                    key={id}
                    className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
                      isSelected
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                        : 'bg-slate-800/50 text-slate-400 border-slate-700/50'
                    }`}
                  >
                    {isSelected ? '✓ ' : ''}
                    {t(skill.nameKey)}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="space-y-6">
            {Array.from(skillsByCategory.entries()).map(([categoryKey, skills]) => (
              <div key={categoryKey}>
                <h3 className="text-xs font-mono text-slate-500 mb-3 uppercase">{t(categoryKey)}</h3>
                <div className="grid sm:grid-cols-2 gap-3">
                  {skills.map((skill) => {
                    const isSelected = selectedSkills.includes(skill.id);
                    const isRequired = career.requiredSkills.includes(skill.id);
                    return (
                      <button
                        key={skill.id}
                        onClick={() => toggleSkill(skill.id)}
                        className={`flex items-start gap-3 p-4 rounded-xl border transition-all duration-200 text-start ${
                          isSelected
                            ? 'bg-primary-500/10 border-primary-500/30'
                            : 'glass-card-light hover:border-slate-600/50'
                        }`}
                      >
                        <div className="mt-0.5">
                          {isSelected ? (
                            <CheckCircle2 className="w-5 h-5 text-primary-400" />
                          ) : (
                            <Circle className="w-5 h-5 text-slate-600" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-medium text-sm text-white">{t(skill.nameKey)}</span>
                            {isRequired && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20">
                                {t('analysis.required')}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">{t(skill.descriptionKey)}</p>
                          <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-500">
                            <span
                              className={`px-1.5 py-0.5 rounded ${
                                skill.difficulty === 'beginner'
                                  ? 'bg-emerald-500/10 text-emerald-400'
                                  : skill.difficulty === 'intermediate'
                                    ? 'bg-amber-500/10 text-amber-400'
                                    : 'bg-rose-500/10 text-rose-400'
                              }`}
                            >
                              {t(`difficulty.${skill.difficulty}`)}
                            </span>
                            <span>~{skill.estimatedHours}h</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="sticky bottom-4 mt-8">
            <div className="glass-card rounded-xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="text-sm text-slate-400">
                {t('analysis.skills.summary', {
                  selected: selectedSkills.length,
                  remaining: career.requiredSkills.filter((s) => !selectedSkills.includes(s)).length,
                })}
              </div>
              <button
                onClick={handleAnalyze}
                className="w-full sm:w-auto px-6 py-3 bg-gradient-to-r from-primary-500 to-accent-500 text-white font-semibold rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2"
              >
                <Brain className="w-4 h-4" />
                {t('analysis.skills.analyze')}
              </button>
            </div>
          </div>
        </div>
      )}

      {step === 'analyzing' && (
        <div className="flex flex-col items-center justify-center py-20">
          <div className="relative mb-8">
            <div className="w-24 h-24 rounded-full border-4 border-primary-500/20 border-t-primary-500 animate-spin" />
            <Brain className="w-10 h-10 text-primary-400 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
          </div>
          <h2 className="text-2xl font-bold text-white mb-3">{t('analysis.analyzing.title')}</h2>
          <div className="space-y-2 text-sm text-slate-400">
            <p className="animate-pulse">{t('analysis.analyzing.step1', { career: career ? t(career.titleKey) : '' })}</p>
            <p className="animate-pulse" style={{ animationDelay: '0.5s' }}>
              {t('analysis.analyzing.step2')}
            </p>
            <p className="animate-pulse" style={{ animationDelay: '1s' }}>
              {t('analysis.analyzing.step3')}
            </p>
          </div>
        </div>
      )}

      {step === 'results' && result && career && (
        <div>
          <div className="text-center mb-8">
            <Sparkles className="w-8 h-8 text-primary-400 mx-auto mb-3" />
            <h1 className="text-2xl sm:text-3xl font-bold mb-2">
              {t('analysis.results.title')} <span className="gradient-text">{t('analysis.results.titleAccent')}</span>
            </h1>
            <p className="text-slate-400 text-sm">
              {t('analysis.results.for')} <strong className="text-white">{career.icon} {t(career.titleKey)}</strong>
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <div className="glass-card rounded-xl p-4 text-center">
              <div className="text-3xl font-bold text-white">{result.completionPercentage}%</div>
              <div className="text-xs text-slate-400 mt-1">{t('analysis.results.covered')}</div>
              <div className="w-full h-1.5 bg-slate-700 rounded-full mt-2">
                <div className="progress-bar h-full rounded-full" style={{ width: `${result.completionPercentage}%` }} />
              </div>
            </div>
            <div className="glass-card rounded-xl p-4 text-center">
              <div className="text-3xl font-bold text-emerald-400">{result.knownSkillIds.length}</div>
              <div className="text-xs text-slate-400 mt-1">{t('analysis.results.known')}</div>
            </div>
            <div className="glass-card rounded-xl p-4 text-center">
              <div className="text-3xl font-bold text-amber-400">{result.missingSkillIds.length}</div>
              <div className="text-xs text-slate-400 mt-1">{t('analysis.results.missing')}</div>
            </div>
            <div className="glass-card rounded-xl p-4 text-center">
              <div className="text-3xl font-bold text-primary-400">{result.totalHours}h</div>
              <div className="text-xs text-slate-400 mt-1">{t('analysis.results.hours')}</div>
            </div>
          </div>

          {result.knownSkillIds.length > 0 && (
            <div className="glass-card rounded-xl p-5 mb-6">
              <h3 className="text-sm font-bold text-emerald-400 mb-3 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                {t('analysis.results.knownTitle', { count: result.knownSkillIds.length })}
              </h3>
              <div className="flex flex-wrap gap-2">
                {result.knownSkillIds.map((id) => {
                  const skill = bundle.skills[id];
                  return skill ? (
                    <span
                      key={id}
                      className="text-xs px-3 py-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    >
                      ✓ {t(skill.nameKey)}
                    </span>
                  ) : null;
                })}
              </div>
            </div>
          )}

          {result.missingSkillIds.length > 0 ? (
            <div className="glass-card rounded-xl p-5 mb-6">
              <h3 className="text-sm font-bold text-amber-400 mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                {t('analysis.results.gapsTitle', { count: result.missingSkillIds.length })}
              </h3>
              <div className="space-y-3">
                {result.missingSkillIds.map((id, i) => {
                  const skill = bundle.skills[id];
                  if (!skill) return null;
                  return (
                    <div
                      key={id}
                      className="flex items-start gap-3 p-3 rounded-lg bg-slate-800/30 border border-slate-700/30"
                    >
                      <div className="w-7 h-7 rounded-lg bg-primary-500/20 flex items-center justify-center text-primary-400 text-xs font-bold flex-shrink-0">
                        {i + 1}
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-sm text-white">{t(skill.nameKey)}</span>
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded ${
                              skill.difficulty === 'beginner'
                                ? 'bg-emerald-500/10 text-emerald-400'
                                : skill.difficulty === 'intermediate'
                                  ? 'bg-amber-500/10 text-amber-400'
                                  : 'bg-rose-500/10 text-rose-400'
                            }`}
                          >
                            {t(`difficulty.${skill.difficulty}`)}
                          </span>
                          <span className="text-[10px] text-slate-500">~{skill.estimatedHours}h</span>
                        </div>
                        <p className="text-xs text-slate-400 mt-0.5">{t(skill.descriptionKey)}</p>
                        {skill.prerequisites.length > 0 && (
                          <p className="text-[10px] text-slate-500 mt-1">
                            {t('analysis.results.prereqs')}{' '}
                            {skill.prerequisites
                              .map((p) => bundle.skills[p])
                              .filter(Boolean)
                              .map((s) => t(s.nameKey))
                              .join(', ')}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="glass-card rounded-xl p-8 mb-6 text-center">
              <div className="text-4xl mb-3">🎉</div>
              <h3 className="text-xl font-bold text-white mb-2">{t('analysis.results.noGaps.title')}</h3>
              <p className="text-sm text-slate-400">{t('analysis.results.noGaps.subtitle')}</p>
            </div>
          )}

          {result.missingSkillIds.length > 0 && (
            <div className="text-center">
              <button
                onClick={() => onNavigate('dashboard')}
                className="px-8 py-3 bg-gradient-to-r from-primary-500 to-accent-500 text-white font-semibold rounded-xl hover:opacity-90 transition-all inline-flex items-center gap-2"
              >
                {t('analysis.results.viewRoadmap')}
                <ArrowRight className="w-4 h-4 rtl:rotate-180" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
