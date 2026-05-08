import { useTranslation } from 'react-i18next';
import { Languages } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../i18n';
import type { Language } from '../types/domain';

const LABELS: Record<Language, string> = {
  en: 'English',
  ur: 'اردو',
};

export default function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { i18n } = useTranslation();
  const current = (i18n.resolvedLanguage || i18n.language || 'en') as Language;

  return (
    <div className="inline-flex items-center gap-1 rounded-lg border border-slate-700/50 bg-slate-800/50 p-0.5">
      {!compact && <Languages className="ms-2 me-1 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />}
      {SUPPORTED_LANGUAGES.map((lng) => (
        <button
          key={lng}
          type="button"
          onClick={() => i18n.changeLanguage(lng)}
          aria-pressed={current === lng}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
            current === lng
              ? 'bg-primary-500/20 text-primary-300'
              : 'text-slate-400 hover:bg-white/5 hover:text-white'
          }`}
        >
          {LABELS[lng]}
        </button>
      ))}
    </div>
  );
}
