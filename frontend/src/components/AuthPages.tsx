import { useState } from 'react';
import { Brain, Mail, Lock, User, Eye, EyeOff, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../stores/AuthContext';
import LanguageSwitcher from './LanguageSwitcher';
import type { Language } from '../types/domain';

interface AuthPagesProps {
  mode: 'login' | 'register';
  onNavigate: (page: string) => void;
}

export default function AuthPages({ mode, onNavigate }: AuthPagesProps) {
  const { t, i18n } = useTranslation();
  const { login, register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const isRegister = mode === 'register';

  const validateEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!validateEmail(email)) {
      setError(t('auth.error.email'));
      return;
    }
    if (password.length < 6) {
      setError(t('auth.error.password'));
      return;
    }
    if (isRegister && password !== confirmPassword) {
      setError(t('auth.error.passwordMatch'));
      return;
    }
    if (isRegister && !name.trim()) {
      setError(t('auth.error.name'));
      return;
    }

    setLoading(true);
    try {
      const lang = (i18n.resolvedLanguage || i18n.language || 'en') as Language;
      if (isRegister) {
        await register(name, email, password, lang);
      } else {
        await login(email, password);
      }
      setSuccess(true);
      setTimeout(() => onNavigate('analyze'), 800);
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'INVALID_CREDENTIALS') setError(t('auth.error.invalidCredentials'));
      else if (code === 'USER_EXISTS') setError(t('auth.error.userExists'));
      else setError(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const passwordStrength = (p: string) => {
    let score = 0;
    if (p.length >= 6) score++;
    if (p.length >= 10) score++;
    if (/[A-Z]/.test(p)) score++;
    if (/[0-9]/.test(p)) score++;
    if (/[^A-Za-z0-9]/.test(p)) score++;
    return score;
  };

  const strength = passwordStrength(password);
  const strengthLabels = [0, 1, 2, 3, 4, 5].map((i) => t(`auth.passwordStrength.${i}`));
  const strengthColors = ['', 'bg-rose-500', 'bg-amber-500', 'bg-yellow-500', 'bg-emerald-400', 'bg-emerald-500'];

  return (
    <div className="min-h-screen flex items-center justify-center px-4 pt-20 pb-10 relative">
      <div className="absolute inset-0 bg-grid opacity-50" />
      <div className="absolute top-20 left-1/3 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl" />
      <div className="absolute bottom-20 right-1/3 w-96 h-96 bg-accent-500/10 rounded-full blur-3xl" />

      <div className="relative w-full max-w-md">
        <div className="flex justify-end mb-3">
          <LanguageSwitcher />
        </div>

        <div className="glass-card rounded-2xl p-8">
          <div className="text-center mb-8">
            <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center mx-auto mb-4">
              <Brain className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-white mb-1">
              {isRegister ? t('auth.register.title') : t('auth.login.title')}
            </h1>
            <p className="text-sm text-slate-400">
              {isRegister ? t('auth.register.subtitle') : t('auth.login.subtitle')}
            </p>
          </div>

          {success && (
            <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg mb-6 text-emerald-400 text-sm">
              <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
              {isRegister ? t('auth.success.register') : t('auth.success.login')}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg mb-6 text-rose-400 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegister && (
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">{t('auth.field.name')}</label>
                <div className="relative">
                  <User className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('auth.field.namePlaceholder')}
                    className="w-full ps-10 pe-4 py-3 bg-slate-800/50 border border-slate-700/50 rounded-xl text-white placeholder-slate-500 text-sm focus:border-primary-500/50 transition-colors"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">{t('auth.field.email')}</label>
              <div className="relative">
                <Mail className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('auth.field.emailPlaceholder')}
                  className="w-full ps-10 pe-4 py-3 bg-slate-800/50 border border-slate-700/50 rounded-xl text-white placeholder-slate-500 text-sm focus:border-primary-500/50 transition-colors"
                  dir="ltr"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">{t('auth.field.password')}</label>
              <div className="relative">
                <Lock className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full ps-10 pe-12 py-3 bg-slate-800/50 border border-slate-700/50 rounded-xl text-white placeholder-slate-500 text-sm focus:border-primary-500/50 transition-colors"
                  dir="ltr"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {isRegister && password.length > 0 && (
                <div className="mt-2">
                  <div className="flex gap-1">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <div
                        key={i}
                        className={`h-1 flex-1 rounded-full ${i <= strength ? strengthColors[strength] : 'bg-slate-700'}`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{strengthLabels[strength]}</p>
                </div>
              )}
            </div>

            {isRegister && (
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1.5">{t('auth.field.confirmPassword')}</label>
                <div className="relative">
                  <Lock className="absolute start-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full ps-10 pe-4 py-3 bg-slate-800/50 border border-slate-700/50 rounded-xl text-white placeholder-slate-500 text-sm focus:border-primary-500/50 transition-colors"
                    dir="ltr"
                  />
                  {confirmPassword && password === confirmPassword && (
                    <CheckCircle2 className="absolute end-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-400" />
                  )}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-gradient-to-r from-primary-500 to-accent-500 text-white font-semibold rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  {isRegister ? t('auth.register.button') : t('auth.login.button')}
                  <ArrowRight className="w-4 h-4 rtl:rotate-180" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-slate-400">
              {isRegister ? t('auth.haveAccount') : t('auth.noAccount')}
              <button
                onClick={() => onNavigate(isRegister ? 'login' : 'register')}
                className="ms-1 text-primary-400 hover:text-primary-300 font-medium"
              >
                {isRegister ? t('auth.signInLink') : t('auth.signUpLink')}
              </button>
            </p>
          </div>
        </div>

        <div className="mt-4 glass-card-light rounded-xl p-4 text-center">
          <p className="text-xs text-slate-500 leading-relaxed">{t('auth.localNotice')}</p>
        </div>
      </div>
    </div>
  );
}
