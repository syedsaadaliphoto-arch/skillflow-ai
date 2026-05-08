import React, { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  BookOpen,
  Clock,
  Trophy,
  Star,
  ExternalLink,
  Video,
  FileText,
  Code,
  GraduationCap,
  Lock,
  CheckCircle2,
  Play,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  RefreshCw,
  Zap,
  Globe,
  ArrowRight,
  Flame,
  Award,
  Sparkles,
  Download,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useContent } from '../stores/ContentContext';
import { useAuth } from '../stores/AuthContext';
import { resourcesForSkill } from '../lib/content';
import { loadQuizzes, type QuizQuestion } from '../lib/quizzes';
import { fetchStats, recordEvent, type GamStats } from '../lib/gamification';
import { exportLearningPathPdf } from '../lib/pdfExport';
import type {
  SkillGapResult,
  LearningModule,
  ResourceLanguage,
  LearningResource,
  ResourceType,
} from '../types/domain';

interface DashboardProps {
  selectedCareer: string;
  analysisResult: SkillGapResult | null;
  onNavigate: (page: string) => void;
}

const RESOURCE_ICON: Record<ResourceType, React.ReactElement> = {
  video: <Video className="w-4 h-4 text-red-400" />,
  article: <FileText className="w-4 h-4 text-blue-400" />,
  interactive: <Code className="w-4 h-4 text-emerald-400" />,
  course: <GraduationCap className="w-4 h-4 text-purple-400" />,
  book: <BookOpen className="w-4 h-4 text-amber-400" />,
  project: <Star className="w-4 h-4 text-pink-400" />,
};

const PASS_THRESHOLD = 0.6;     // FR-10: < 60% triggers remedial
const PERFECT_THRESHOLD = 1.0;

interface QuizSession {
  moduleId: string;
  questions: QuizQuestion[];
  current: number;
  answers: number[];           // selected option per question, -1 if unanswered
}

export default function Dashboard({ selectedCareer, analysisResult, onNavigate }: DashboardProps) {
  const { t, i18n } = useTranslation();
  const { bundle } = useContent();
  const { user } = useAuth();
  const [modules, setModules] = useState<LearningModule[]>(analysisResult?.modules ?? []);
  const [expandedModule, setExpandedModule] = useState<string | null>(null);
  const [quizSession, setQuizSession] = useState<QuizSession | null>(null);
  const [quizzes, setQuizzes] = useState<Record<string, QuizQuestion[]> | null>(null);
  const [gamStats, setGamStats] = useState<GamStats | null>(null);

  useEffect(() => {
    void loadQuizzes().then(setQuizzes).catch(() => setQuizzes({}));
    void fetchStats().then(setGamStats).catch(() => undefined);
  }, []);

  useEffect(() => {
    setModules(analysisResult?.modules ?? []);
  }, [analysisResult]);

  // Award career-chosen XP once when an analysis lands.
  useEffect(() => {
    if (analysisResult && selectedCareer) {
      void recordEvent('career_chosen').then(setGamStats);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCareer, analysisResult?.careerId]);

  const career = useMemo(
    () => bundle?.careers.find((c) => c.id === selectedCareer),
    [bundle, selectedCareer],
  );

  if (!bundle) return null;

  if (!analysisResult || !career || modules.length === 0) {
    return (
      <div className="min-h-screen pt-24 flex items-center justify-center text-center px-4">
        <div className="glass-card rounded-2xl p-10 max-w-md">
          <Brain className="w-16 h-16 text-slate-600 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-2">{t('dashboard.empty.title')}</h2>
          <p className="text-slate-400 text-sm mb-5">{t('dashboard.empty.subtitle')}</p>
          <button
            onClick={() => onNavigate('analyze')}
            className="px-5 py-2.5 bg-gradient-to-r from-primary-500 to-accent-500 text-white font-semibold rounded-xl inline-flex items-center gap-2"
          >
            {t('dashboard.empty.cta')}
            <ArrowRight className="w-4 h-4 rtl:rotate-180" />
          </button>
        </div>
      </div>
    );
  }

  const completedCount = modules.filter((m) => m.status === 'completed').length;
  const totalModules = modules.length;
  const progressPercent = totalModules > 0 ? Math.round((completedCount / totalModules) * 100) : 0;
  const remainingHours = modules
    .filter((m) => m.status !== 'completed')
    .reduce((sum, m) => sum + (bundle.skills[m.skillId]?.estimatedHours ?? 0), 0);
  const totalResources = modules.reduce((sum, m) => sum + m.resourceIds.length, 0);

  const preferredLanguage = (i18n.resolvedLanguage || i18n.language) as ResourceLanguage;

  const handleStartModule = async (moduleId: string) => {
    setModules((prev) => prev.map((m) => (m.id === moduleId ? { ...m, status: 'in-progress' } : m)));
    const stats = await recordEvent('module_started');
    setGamStats(stats);
  };

  const handleOpenQuiz = (mod: LearningModule) => {
    if (!quizzes) return;
    const questionBank = quizzes[mod.skillId];
    if (!questionBank || questionBank.length === 0) {
      // No quiz available — auto-pass. Rare for Phase 4 (every skill has 5).
      void completeModule(mod.id, true, 100);
      return;
    }
    // Take up to 5 questions, shuffled.
    const picked = [...questionBank].sort(() => Math.random() - 0.5).slice(0, 5);
    setQuizSession({
      moduleId: mod.id,
      questions: picked,
      current: 0,
      answers: new Array(picked.length).fill(-1),
    });
  };

  const handleSelectAnswer = (idx: number) => {
    if (!quizSession) return;
    setQuizSession((s) => {
      if (!s) return s;
      const next = [...s.answers];
      next[s.current] = idx;
      return { ...s, answers: next };
    });
  };

  const handleAdvanceQuiz = () => {
    if (!quizSession) return;
    if (quizSession.current < quizSession.questions.length - 1) {
      setQuizSession({ ...quizSession, current: quizSession.current + 1 });
      return;
    }
    // All questions answered — score it.
    const correct = quizSession.questions.reduce(
      (acc, q, i) => acc + (quizSession.answers[i] === q.correct ? 1 : 0),
      0,
    );
    const ratio = correct / quizSession.questions.length;
    const score = Math.round(ratio * 100);
    void completeModule(quizSession.moduleId, ratio >= PASS_THRESHOLD, score, ratio >= PERFECT_THRESHOLD);
    setQuizSession(null);
  };

  const completeModule = async (moduleId: string, passed: boolean, score: number, perfect = false) => {
    let newProgress = 0;
    setModules((prev) => {
      const updated = [...prev];
      const idx = updated.findIndex((m) => m.id === moduleId);
      if (idx === -1) return prev;
      if (passed) {
        updated[idx] = { ...updated[idx], status: 'completed', quizScore: score };
        if (idx + 1 < updated.length && updated[idx + 1].status === 'locked') {
          updated[idx + 1] = { ...updated[idx + 1], status: 'available' };
        }
      } else {
        updated[idx] = { ...updated[idx], status: 'remedial', quizScore: score };
      }
      const completed = updated.filter((m) => m.status === 'completed').length;
      newProgress = updated.length ? Math.round((completed / updated.length) * 100) : 0;
      return updated;
    });
    if (passed) {
      const events = [
        recordEvent('module_completed', 1, { progress_percent: newProgress }),
        recordEvent('quiz_passed'),
      ];
      if (perfect) events.push(recordEvent('quiz_perfect'));
      const results = await Promise.all(events);
      setGamStats(results[results.length - 1]);
    }
  };

  const handleRetryRemedial = (moduleId: string) => {
    setModules((prev) =>
      prev.map((m) => (m.id === moduleId ? { ...m, status: 'in-progress', quizScore: undefined } : m)),
    );
  };

  const handleResourceClick = () => {
    void recordEvent('resource_clicked').then(setGamStats);
  };

  const statusConfig: Record<
    LearningModule['status'],
    { labelKey: string; color: string; bgColor: string; icon: React.ReactElement }
  > = {
    locked: {
      labelKey: 'dashboard.status.locked',
      color: 'text-slate-500',
      bgColor: 'bg-slate-800/30 border-slate-700/30',
      icon: <Lock className="w-4 h-4" />,
    },
    available: {
      labelKey: 'dashboard.status.available',
      color: 'text-primary-400',
      bgColor: 'bg-primary-500/5 border-primary-500/20',
      icon: <Play className="w-4 h-4" />,
    },
    'in-progress': {
      labelKey: 'dashboard.status.in-progress',
      color: 'text-amber-400',
      bgColor: 'bg-amber-500/5 border-amber-500/20',
      icon: <Zap className="w-4 h-4" />,
    },
    completed: {
      labelKey: 'dashboard.status.completed',
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/5 border-emerald-500/20',
      icon: <CheckCircle2 className="w-4 h-4" />,
    },
    remedial: {
      labelKey: 'dashboard.status.remedial',
      color: 'text-rose-400',
      bgColor: 'bg-rose-500/5 border-rose-500/20',
      icon: <AlertTriangle className="w-4 h-4" />,
    },
  };

  return (
    <div className="min-h-screen pt-24 pb-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto relative">
      <div className="absolute top-20 end-0 w-96 h-96 bg-primary-500/5 rounded-full blur-3xl" />
      <div className="absolute bottom-40 start-0 w-96 h-96 bg-accent-500/5 rounded-full blur-3xl" />

      <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold mb-1">
            {t('dashboard.welcome')} <span className="gradient-text">{user?.name ?? ''}</span>
          </h1>
          <p className="text-slate-400 text-sm flex items-center gap-2">
            <span>{career.icon}</span>
            {t('dashboard.path')} {t(career.titleKey)}
          </p>
        </div>
        <button
          onClick={() => {
            void exportLearningPathPdf({
              user,
              career,
              result: analysisResult,
              modules,
              bundle,
              t,
              language: (i18n.resolvedLanguage || i18n.language) === 'ur' ? 'ur' : 'en',
            });
          }}
          className="self-start px-4 py-2 rounded-xl bg-slate-800/60 border border-slate-700/50 text-sm text-slate-200 hover:bg-slate-800 hover:border-primary-500/40 hover:text-white transition-colors inline-flex items-center gap-2"
        >
          <Download className="w-4 h-4" />
          {t('dashboard.exportPdf')}
        </button>
      </div>

      {/* Gamification panel */}
      {gamStats && <GamificationPanel stats={gamStats} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <OverviewCard icon={<Trophy className="w-4 h-4 text-primary-400" />} label={t('dashboard.overview.progress')}>
          <div className="text-2xl font-bold text-white">{progressPercent}%</div>
          <div className="w-full h-1.5 bg-slate-700 rounded-full mt-2">
            <div className="progress-bar h-full rounded-full" style={{ width: `${progressPercent}%` }} />
          </div>
        </OverviewCard>
        <OverviewCard icon={<CheckCircle2 className="w-4 h-4 text-emerald-400" />} label={t('dashboard.overview.completed')}>
          <div className="text-2xl font-bold text-white">
            {completedCount}
            <span className="text-sm text-slate-500">/{totalModules}</span>
          </div>
        </OverviewCard>
        <OverviewCard icon={<Clock className="w-4 h-4 text-amber-400" />} label={t('dashboard.overview.remaining')}>
          <div className="text-2xl font-bold text-white">{remainingHours}h</div>
        </OverviewCard>
        <OverviewCard icon={<BookOpen className="w-4 h-4 text-accent-400" />} label={t('dashboard.overview.resources')}>
          <div className="text-2xl font-bold text-white">{totalResources}</div>
        </OverviewCard>
      </div>

      <div className="mb-6">
        <h2 className="text-xl font-bold text-white mb-1 flex items-center gap-2">
          <Brain className="w-5 h-5 text-primary-400" />
          {t('dashboard.roadmap.title')}
        </h2>
        <p className="text-sm text-slate-400">{t('dashboard.roadmap.subtitle')}</p>
      </div>

      <div className="space-y-4">
        {modules.map((mod, idx) => {
          const skill = bundle.skills[mod.skillId];
          if (!skill) return null;
          const config = statusConfig[mod.status];
          const isExpanded = expandedModule === mod.id;
          const isQuizzing = quizSession?.moduleId === mod.id;
          const resources = resourcesForSkill(bundle, mod.skillId, preferredLanguage);

          return (
            <div key={mod.id} className={`rounded-2xl border transition-all duration-300 ${config.bgColor}`}>
              <button
                type="button"
                className="w-full p-5 cursor-pointer text-start"
                onClick={() => setExpandedModule(isExpanded ? null : mod.id)}
              >
                <div className="flex items-start gap-4">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                        mod.status === 'completed'
                          ? 'bg-emerald-500'
                          : mod.status === 'in-progress'
                            ? 'bg-amber-500'
                            : mod.status === 'remedial'
                              ? 'bg-rose-500'
                              : mod.status === 'available'
                                ? 'bg-primary-500'
                                : 'bg-slate-700'
                      }`}
                    >
                      {mod.status === 'completed' ? (
                        <CheckCircle2 className="w-5 h-5 text-white" />
                      ) : mod.status === 'locked' ? (
                        <Lock className="w-5 h-5 text-slate-400" />
                      ) : (
                        <span className="text-white font-bold text-sm">{idx + 1}</span>
                      )}
                    </div>
                    {idx < modules.length - 1 && (
                      <div
                        className={`w-0.5 h-4 mt-2 ${
                          mod.status === 'completed' ? 'bg-emerald-500/50' : 'bg-slate-700'
                        }`}
                      />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className="text-xs font-mono text-slate-500">
                        {t('dashboard.module.week', { n: mod.weekNumber })}
                      </span>
                      <span className={`text-xs flex items-center gap-1 ${config.color}`}>
                        {config.icon}
                        {t(config.labelKey)}
                      </span>
                      {mod.quizScore !== undefined && (
                        <span
                          className={`text-xs px-2 py-0.5 rounded-full ${
                            mod.quizScore >= 70
                              ? 'bg-emerald-500/10 text-emerald-400'
                              : 'bg-rose-500/10 text-rose-400'
                          }`}
                        >
                          {t('dashboard.module.quizScore', { score: mod.quizScore })}
                        </span>
                      )}
                    </div>
                    <h3 className={`font-bold text-lg ${mod.status === 'locked' ? 'text-slate-500' : 'text-white'}`}>
                      {t(skill.nameKey)}
                    </h3>
                    <p className={`text-sm mt-0.5 ${mod.status === 'locked' ? 'text-slate-600' : 'text-slate-400'}`}>
                      {t(skill.descriptionKey)}
                    </p>
                    <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {t('dashboard.module.hours', { n: skill.estimatedHours })}
                      </span>
                      <span className="flex items-center gap-1">
                        <BookOpen className="w-3 h-3" />
                        {t('dashboard.module.resources', { n: resources.length })}
                      </span>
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
                    </div>
                  </div>

                  <div className="flex-shrink-0">
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-500" />
                    )}
                  </div>
                </div>
              </button>

              {isExpanded && mod.status !== 'locked' && (
                <div className="px-5 pb-5 border-t border-slate-700/30 pt-4 ms-14">
                  {mod.status === 'remedial' && (
                    <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-500/5 border border-rose-500/20 mb-4">
                      <AlertTriangle className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-sm font-bold text-rose-300 mb-1">{t('dashboard.remedial.title')}</h4>
                        <p className="text-xs text-slate-400">{t('dashboard.remedial.subtitle')}</p>
                        <button
                          onClick={() => handleRetryRemedial(mod.id)}
                          className="mt-2 px-3 py-1.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-lg text-xs font-medium flex items-center gap-1 hover:bg-rose-500/20 transition-colors"
                        >
                          <RefreshCw className="w-3 h-3" />
                          {t('dashboard.remedial.retry')}
                        </button>
                      </div>
                    </div>
                  )}

                  <h4 className="text-sm font-bold text-slate-300 mb-3 flex items-center gap-2">
                    <Star className="w-4 h-4 text-amber-400" />
                    {t('dashboard.resources.title')}
                  </h4>
                  {resources.length === 0 ? (
                    <p className="text-xs text-slate-500 italic mb-4">{t('dashboard.resources.empty')}</p>
                  ) : (
                    <div className="space-y-2 mb-4">
                      {resources.map((resource) => (
                        <ResourceRow
                          key={resource.id}
                          resource={resource}
                          preferredLanguage={preferredLanguage}
                          onClick={handleResourceClick}
                        />
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {mod.status === 'available' && (
                      <button
                        onClick={() => handleStartModule(mod.id)}
                        className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg flex items-center gap-1.5 hover:bg-primary-600 transition-colors"
                      >
                        <Play className="w-4 h-4" />
                        {t('dashboard.action.start')}
                      </button>
                    )}
                    {mod.status === 'in-progress' && !isQuizzing && (
                      <button
                        onClick={() => handleOpenQuiz(mod)}
                        className="px-4 py-2 bg-gradient-to-r from-primary-500 to-accent-500 text-white text-sm font-medium rounded-lg flex items-center gap-1.5 hover:opacity-90 transition-all"
                      >
                        <GraduationCap className="w-4 h-4" />
                        {t('dashboard.action.quiz')}
                      </button>
                    )}
                  </div>

                  {isQuizzing && quizSession && (
                    <QuizPanel
                      session={quizSession}
                      skillName={t(skill.nameKey)}
                      onSelect={handleSelectAnswer}
                      onAdvance={handleAdvanceQuiz}
                      onCancel={() => setQuizSession(null)}
                    />
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GamificationPanel({ stats }: { stats: GamStats }) {
  const { t } = useTranslation();
  const earnedCount = stats.badges.filter((b) => b.earned).length;
  const xpForLevel = stats.level * stats.level * 100;
  const xpForNext = (stats.level + 1) * (stats.level + 1) * 100;
  const xpProgress = Math.min(
    100,
    Math.round(((stats.xp - xpForLevel) / Math.max(1, xpForNext - xpForLevel)) * 100),
  );

  return (
    <div className="glass-card rounded-2xl p-5 mb-6">
      <div className="flex flex-wrap items-center gap-4 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center text-white font-black text-lg">
            {stats.level}
          </div>
          <div>
            <div className="text-xs text-slate-500">{t('gam.level')}</div>
            <div className="text-sm font-bold text-white">
              {t('gam.xp', { n: stats.xp.toLocaleString() })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 ms-2">
          <Flame className="w-5 h-5 text-amber-400" />
          <div>
            <div className="text-xs text-slate-500">{t('gam.streak')}</div>
            <div className="text-sm font-bold text-white">
              {t('gam.streakDays', { n: stats.streak_days })}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Award className="w-5 h-5 text-purple-400" />
          <div>
            <div className="text-xs text-slate-500">{t('gam.badges')}</div>
            <div className="text-sm font-bold text-white">{earnedCount} / {stats.badges.length}</div>
          </div>
        </div>

        <div className="flex-1 min-w-[200px]">
          <div className="flex items-center justify-between text-[10px] text-slate-500 mb-1">
            <span>{t('gam.toNextLevel')}</span>
            <span>{xpForNext - stats.xp} XP</span>
          </div>
          <div className="h-1.5 bg-slate-700/50 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-primary-500 to-accent-500"
              style={{ width: `${xpProgress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {stats.badges.map((badge) => (
          <div
            key={badge.id}
            title={t(badge.descKey)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border transition-colors ${
              badge.earned
                ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                : 'bg-slate-800/40 text-slate-500 border-slate-700/40 opacity-60'
            }`}
          >
            {badge.earned ? <Sparkles className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
            {t(badge.labelKey)}
          </div>
        ))}
      </div>
    </div>
  );
}

function QuizPanel({
  session,
  skillName,
  onSelect,
  onAdvance,
  onCancel,
}: {
  session: QuizSession;
  skillName: string;
  onSelect: (idx: number) => void;
  onAdvance: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const question = session.questions[session.current];
  const selected = session.answers[session.current];
  const total = session.questions.length;
  const isLast = session.current === total - 1;

  return (
    <div className="mt-4 p-4 rounded-xl bg-slate-800/50 border border-primary-500/20">
      <div className="flex items-center justify-between mb-3">
        <h4 className="text-sm font-bold text-white flex items-center gap-2">
          <GraduationCap className="w-4 h-4 text-primary-400" />
          {t('dashboard.quiz.title', { skill: skillName })}
        </h4>
        <span className="text-xs text-slate-400">
          {t('dashboard.quiz.progress', { current: session.current + 1, total })}
        </span>
      </div>
      {/* Progress dots */}
      <div className="flex gap-1 mb-4">
        {session.questions.map((_, i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full ${
              i < session.current
                ? session.answers[i] === session.questions[i].correct
                  ? 'bg-emerald-400'
                  : 'bg-rose-400'
                : i === session.current
                  ? 'bg-primary-400'
                  : 'bg-slate-700'
            }`}
          />
        ))}
      </div>
      <p className="text-sm text-slate-200 mb-4">{question.q}</p>
      <div className="space-y-2 mb-4">
        {question.options.map((opt, oi) => (
          <button
            key={oi}
            onClick={() => onSelect(oi)}
            className={`w-full text-start p-3 rounded-lg text-sm transition-all ${
              selected === oi
                ? 'bg-primary-500/20 border border-primary-500/50 text-white'
                : 'bg-slate-800/30 border border-slate-700/30 text-slate-300 hover:border-slate-600/50'
            }`}
          >
            <span className="font-mono text-xs text-slate-500 me-2">
              {String.fromCharCode(65 + oi)}.
            </span>
            {opt}
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button
          onClick={onAdvance}
          disabled={selected === -1}
          className="px-4 py-2 bg-primary-500 text-white text-sm font-medium rounded-lg hover:bg-primary-600 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {isLast ? t('dashboard.quiz.submit') : t('common.next')}
        </button>
        <button
          onClick={onCancel}
          className="px-4 py-2 bg-slate-700 text-slate-300 text-sm rounded-lg hover:bg-slate-600 transition-colors"
        >
          {t('dashboard.quiz.cancel')}
        </button>
      </div>
    </div>
  );
}

function OverviewCard({
  icon,
  label,
  children,
}: {
  icon: React.ReactElement;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="glass-card rounded-xl p-5">
      <div className="flex items-center gap-2 mb-3">
        <div className="w-8 h-8 rounded-lg bg-slate-800/60 flex items-center justify-center">{icon}</div>
        <span className="text-xs text-slate-500">{label}</span>
      </div>
      {children}
    </div>
  );
}

function ResourceRow({
  resource,
  preferredLanguage,
  onClick,
}: {
  resource: LearningResource;
  preferredLanguage: ResourceLanguage;
  onClick?: () => void;
}) {
  const { t } = useTranslation();
  const matches = resource.language === preferredLanguage;
  const langLabel =
    resource.language === 'multi'
      ? t('dashboard.resources.languageBadge.multi')
      : resource.language === 'ur'
        ? t('dashboard.resources.languageBadge.ur')
        : t('dashboard.resources.languageBadge.en');

  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onClick}
      className="flex items-center gap-3 p-3 rounded-lg bg-slate-800/30 border border-slate-700/30 hover:border-slate-600/50 transition-colors group"
    >
      {RESOURCE_ICON[resource.type]}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm text-white font-medium truncate">{resource.title}</span>
          {matches && (
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
              <Globe className="w-2.5 h-2.5" />
              {langLabel}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[10px] text-slate-500 mt-0.5">
          <span className="capitalize">{resource.provider}</span>
          {resource.durationMinutes && (
            <span>⏱ {Math.round(resource.durationMinutes / 60 * 10) / 10}h</span>
          )}
          {resource.views && resource.views > 1000 && (
            <span>👁 {(resource.views / 1_000_000).toFixed(1)}M</span>
          )}
          {!matches && resource.language !== 'en' && <span>· {langLabel}</span>}
        </div>
      </div>
      <div className="flex items-center gap-2 flex-shrink-0">
        <div
          className={`text-xs font-bold px-2 py-0.5 rounded-full ${
            resource.qualityScore >= 95
              ? 'bg-emerald-500/10 text-emerald-400'
              : resource.qualityScore >= 90
                ? 'bg-primary-500/10 text-primary-400'
                : 'bg-amber-500/10 text-amber-400'
          }`}
        >
          {resource.qualityScore}
        </div>
        <ExternalLink className="w-3.5 h-3.5 text-slate-500 group-hover:text-primary-400 transition-colors" />
      </div>
    </a>
  );
}
