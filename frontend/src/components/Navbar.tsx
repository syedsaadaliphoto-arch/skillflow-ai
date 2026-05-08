import { useEffect, useState } from 'react';
import { Brain, Menu, X, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../stores/AuthContext';
import LanguageSwitcher from './LanguageSwitcher';

interface NavbarProps {
  currentPage: string;
  onNavigate: (page: string) => void;
  isLoggedIn: boolean;
  userName: string;
}

export default function Navbar({ currentPage, onNavigate, isLoggedIn, userName }: NavbarProps) {
  const { t } = useTranslation();
  const { logout } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const navItems: { id: string; label: string }[] = [
    { id: 'home', label: t('nav.home') },
    { id: 'explore', label: t('nav.explore') },
    { id: 'market', label: t('nav.market') },
    ...(isLoggedIn
      ? [
          { id: 'analyze', label: t('nav.analyze') },
          { id: 'dashboard', label: t('nav.dashboard') },
          { id: 'admin', label: t('nav.admin') },
        ]
      : []),
  ];

  const handleSignOut = () => {
    logout();
    onNavigate('home');
    setMobileOpen(false);
  };

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? 'glass-card shadow-2xl shadow-black/20' : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <button onClick={() => onNavigate('home')} className="flex items-center gap-2 group">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center group-hover:scale-110 transition-transform">
              <Brain className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold gradient-text">{t('app.name')}</span>
          </button>

          <div className="hidden md:flex items-center gap-1" role="navigation" aria-label="Primary">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                aria-current={currentPage === item.id ? 'page' : undefined}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  currentPage === item.id
                    ? 'bg-primary-500/20 text-primary-300'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-3">
            <LanguageSwitcher />
            {isLoggedIn ? (
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-accent-500 flex items-center justify-center text-white text-sm font-bold">
                  {userName.charAt(0).toUpperCase()}
                </div>
                <span className="text-sm text-slate-300">{userName}</span>
                <button
                  onClick={handleSignOut}
                  aria-label={t('nav.signout')}
                  className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <>
                <button
                  onClick={() => onNavigate('login')}
                  className="px-4 py-2 text-sm text-slate-300 hover:text-white transition-colors"
                >
                  {t('nav.signin')}
                </button>
                <button
                  onClick={() => onNavigate('register')}
                  className="px-4 py-2 bg-gradient-to-r from-primary-500 to-accent-500 text-white text-sm font-medium rounded-lg hover:opacity-90 transition-opacity"
                >
                  {t('nav.getStarted')}
                </button>
              </>
            )}
          </div>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Open menu"
            className="md:hidden text-slate-400 hover:text-white"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden glass-card border-t border-slate-700/50">
          <div className="px-4 py-3 space-y-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  setMobileOpen(false);
                }}
                className={`block w-full text-start px-4 py-2 rounded-lg text-sm ${
                  currentPage === item.id ? 'bg-primary-500/20 text-primary-300' : 'text-slate-400'
                }`}
              >
                {item.label}
              </button>
            ))}
            <div className="pt-3 border-t border-slate-700/50">
              <LanguageSwitcher />
            </div>
            {isLoggedIn ? (
              <button
                onClick={handleSignOut}
                className="w-full mt-2 py-2 text-sm text-slate-300 rounded-lg border border-slate-700 flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                {t('nav.signout')}
              </button>
            ) : (
              <div className="pt-2 border-t border-slate-700/50 flex gap-2">
                <button
                  onClick={() => {
                    onNavigate('login');
                    setMobileOpen(false);
                  }}
                  className="flex-1 py-2 text-sm text-slate-300 rounded-lg border border-slate-700"
                >
                  {t('nav.signin')}
                </button>
                <button
                  onClick={() => {
                    onNavigate('register');
                    setMobileOpen(false);
                  }}
                  className="flex-1 py-2 text-sm bg-primary-500 text-white rounded-lg"
                >
                  {t('nav.getStarted')}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
