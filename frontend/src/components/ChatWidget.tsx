import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, X, Send, ArrowRight, RefreshCw, Sparkles, Bot, User as UserIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  loadCounselorConfig,
  nextStepAuto,
  type Answers,
  type CounselorConfig,
  type CounselorStep,
  type CounselorRecommendation,
} from '../lib/counselor';
import { useContent } from '../stores/ContentContext';

interface ChatWidgetProps {
  onNavigate: (page: string) => void;
  onSelectCareer: (careerId: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'bot' | 'user';
  text: string;
  meta?: {
    questionId?: string;
    optionIds?: string[];
    recommendations?: CounselorRecommendation[];
  };
}

const STORAGE_KEY = 'skillflow.chat.v1';

interface PersistedState {
  open: boolean;
  answers: Answers;
  messages: ChatMessage[];
}

function readState(): PersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as PersistedState;
  } catch { /* ignore corrupt state */ }
  return { open: false, answers: {}, messages: [] };
}

function writeState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* ignore quota */ }
}

export default function ChatWidget({ onNavigate, onSelectCareer }: ChatWidgetProps) {
  const { t, i18n } = useTranslation();
  const { bundle } = useContent();
  const initial = useRef<PersistedState>(readState());
  const [open, setOpen] = useState(initial.current.open);
  const [config, setConfig] = useState<CounselorConfig | null>(null);
  const [answers, setAnswers] = useState<Answers>(initial.current.answers);
  const [messages, setMessages] = useState<ChatMessage[]>(initial.current.messages);
  const [step, setStep] = useState<CounselorStep | null>(null);
  const [pendingMulti, setPendingMulti] = useState<string[]>([]);
  const [thinking, setThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Persist on every change.
  useEffect(() => {
    writeState({ open, answers, messages });
  }, [open, answers, messages]);

  // Close on Escape — standard a11y pattern for popovers.
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open]);

  // Load config once.
  useEffect(() => {
    void loadCounselorConfig().then(setConfig).catch(console.error);
  }, []);

  // Auto-scroll to the latest message.
  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, step, thinking]);

  // Compute the next step whenever answers change (or on first open with empty history).
  useEffect(() => {
    if (!config) return;
    let cancelled = false;
    setThinking(true);
    void nextStepAuto(answers).then((s) => {
      if (cancelled) return;
      setStep(s);
      setThinking(false);

      // If we just transitioned to a question we haven't displayed yet, post it.
      if (s.type === 'question') {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === 'bot' && last.meta?.questionId === s.question.id) return prev;
          return [
            ...prev,
            {
              id: `bot-${s.question.id}-${Date.now()}`,
              role: 'bot',
              text: t(s.question.promptKey) +
                (s.question.type === 'multi' && s.question.max_selections
                  ? ' ' + t('chat.multiHint', { n: s.question.max_selections })
                  : ''),
              meta: { questionId: s.question.id },
            },
          ];
        });
      } else if (s.type === 'recommendations') {
        setMessages((prev) => {
          const last = prev[prev.length - 1];
          if (last?.role === 'bot' && last.meta?.recommendations) return prev;
          return [
            ...prev,
            {
              id: `bot-recs-${Date.now()}`,
              role: 'bot',
              text: t('chat.recommendations.subtitle'),
              meta: { recommendations: s.recommendations },
            },
          ];
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [config, answers, t]);

  // First-open greeting if there's no history yet.
  useEffect(() => {
    if (open && messages.length === 0) {
      setMessages([
        {
          id: 'greet',
          role: 'bot',
          text: t('chat.greeting'),
        },
      ]);
    }
  }, [open, messages.length, t]);

  const handleSelectOption = (option: { id: string; labelKey: string }) => {
    if (!step || step.type !== 'question') return;
    if (step.question.type === 'single') {
      const optionLabel = t(option.labelKey);
      setMessages((prev) => [
        ...prev,
        { id: `user-${Date.now()}`, role: 'user', text: optionLabel },
      ]);
      setAnswers((prev) => ({ ...prev, [step.question.id]: option.id }));
    } else {
      // multi-select: toggle in pending; send when user hits Continue.
      setPendingMulti((prev) =>
        prev.includes(option.id) ? prev.filter((p) => p !== option.id) : [...prev, option.id],
      );
    }
  };

  const handleSubmitMulti = () => {
    if (!step || step.type !== 'question' || step.question.type !== 'multi') return;
    if (pendingMulti.length === 0) return;
    const labels = pendingMulti
      .map((id) => step.question.options.find((o) => o.id === id)?.labelKey)
      .filter((k): k is string => !!k)
      .map((k) => t(k));
    setMessages((prev) => [
      ...prev,
      { id: `user-${Date.now()}`, role: 'user', text: labels.join(', ') },
    ]);
    setAnswers((prev) => ({ ...prev, [step.question.id]: pendingMulti }));
    setPendingMulti([]);
  };

  const handleRestart = () => {
    setAnswers({});
    setPendingMulti([]);
    setMessages([]);
    setStep(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const handlePickCareer = (careerId: string, action: 'explore' | 'analyze') => {
    onSelectCareer(careerId);
    onNavigate(action);
    setOpen(false);
  };

  const greetingHint = useMemo(() => {
    const lang = (i18n.resolvedLanguage || i18n.language || 'en');
    return lang === 'ur' ? '🇵🇰' : '🌟';
  }, [i18n.resolvedLanguage, i18n.language]);

  return (
    <>
      {/* Floating button */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={t('chat.button.open')}
        className="fixed bottom-6 end-6 z-40 group"
      >
        <span className="absolute inset-0 rounded-full bg-gradient-to-r from-primary-500 to-accent-500 blur-lg opacity-50 group-hover:opacity-75 transition-opacity" />
        <span className="relative flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-primary-500 to-accent-500 text-white shadow-lg shadow-primary-500/30">
          {open ? <X className="w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
          <span className="hidden sm:inline text-sm font-semibold">{t('chat.button.open')}</span>
        </span>
      </button>

      {/* Panel */}
      {open && (
        <div
          role="dialog"
          aria-modal="false"
          aria-labelledby="chat-widget-title"
          className="fixed bottom-24 end-4 sm:end-6 z-40 w-[calc(100vw-2rem)] sm:w-[420px] max-h-[80vh] flex flex-col rounded-2xl shadow-2xl shadow-black/50 border border-slate-700/50 bg-slate-900/95 backdrop-blur-xl"
        >
          <div className="flex items-center gap-3 p-4 border-b border-slate-700/50">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <h3 id="chat-widget-title" className="text-sm font-bold text-white">{t('chat.title')} {greetingHint}</h3>
              <p className="text-xs text-slate-400 line-clamp-1">{t('chat.subtitle')}</p>
            </div>
            <button
              onClick={handleRestart}
              aria-label={t('chat.restart')}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              onClick={() => setOpen(false)}
              aria-label={t('common.close')}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m) => (
              <Message
                key={m.id}
                message={m}
                bundle={bundle}
                onPickCareer={handlePickCareer}
              />
            ))}
            {thinking && (
              <div className="flex items-center gap-2 text-xs text-slate-500 ms-10">
                <span className="inline-flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '120ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '240ms' }} />
                </span>
                {t('chat.thinking')}
              </div>
            )}
          </div>

          {/* Composer */}
          {step && step.type === 'question' && (
            <div className="border-t border-slate-700/50 p-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                {step.question.options.map((opt) => {
                  const isSelected = step.question.type === 'multi' && pendingMulti.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      onClick={() => handleSelectOption(opt)}
                      className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                        isSelected
                          ? 'bg-primary-500/20 border-primary-500/50 text-primary-200'
                          : 'bg-slate-800/60 border-slate-700/50 text-slate-200 hover:border-primary-500/40 hover:text-primary-200'
                      }`}
                    >
                      {t(opt.labelKey)}
                    </button>
                  );
                })}
              </div>
              {step.question.type === 'multi' && (
                <button
                  onClick={handleSubmitMulti}
                  disabled={pendingMulti.length === 0}
                  className="w-full py-2 rounded-lg bg-gradient-to-r from-primary-500 to-accent-500 text-white text-sm font-semibold disabled:opacity-40 flex items-center justify-center gap-2"
                >
                  <Send className="w-3.5 h-3.5" />
                  {t('chat.continue')}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

function Message({
  message,
  bundle,
  onPickCareer,
}: {
  message: ChatMessage;
  bundle: ReturnType<typeof useContent>['bundle'];
  onPickCareer: (careerId: string, action: 'explore' | 'analyze') => void;
}) {
  const { t } = useTranslation();
  const isBot = message.role === 'bot';
  return (
    <div className={`flex gap-2 ${isBot ? '' : 'flex-row-reverse'}`}>
      <div
        className={`w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 ${
          isBot ? 'bg-primary-500/20 text-primary-300' : 'bg-slate-700 text-slate-300'
        }`}
      >
        {isBot ? <Bot className="w-4 h-4" /> : <UserIcon className="w-4 h-4" />}
      </div>
      <div
        className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
          isBot ? 'bg-slate-800/70 text-slate-200' : 'bg-primary-500/15 text-primary-100'
        }`}
      >
        <p>{message.text}</p>
        {isBot && message.meta?.recommendations && bundle && (
          <div className="mt-3 space-y-2">
            <div className="text-xs font-semibold text-white">{t('chat.recommendations.title')}</div>
            {message.meta.recommendations.map((rec) => {
              const career = bundle.careers.find((c) => c.id === rec.career_id);
              if (!career) return null;
              return (
                <div
                  key={rec.career_id}
                  className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-3"
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xl flex-shrink-0">{career.icon}</span>
                      <span className="text-sm font-semibold text-white truncate">
                        {t(career.titleKey)}
                      </span>
                    </div>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex-shrink-0">
                      {t('chat.recommendations.match', { percent: Math.round(rec.match_percent) })}
                    </span>
                  </div>
                  {rec.matching_tags.length > 0 && (
                    <div className="text-[11px] text-slate-400 mb-2">
                      {t('chat.recommendations.because')}{' '}
                      {rec.matching_tags
                        .map((tag) => t(`chat.tag.${tag}`, tag))
                        .join(' · ')}
                    </div>
                  )}
                  <div className="flex gap-2">
                    <button
                      onClick={() => onPickCareer(rec.career_id, 'analyze')}
                      className="flex-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-primary-500 to-accent-500 text-white text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      {t('chat.recommendations.analyzeCta')}
                      <ArrowRight className="w-3 h-3 rtl:rotate-180" />
                    </button>
                    <button
                      onClick={() => onPickCareer(rec.career_id, 'explore')}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs hover:bg-slate-700"
                    >
                      {t('chat.recommendations.exploreCta')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
