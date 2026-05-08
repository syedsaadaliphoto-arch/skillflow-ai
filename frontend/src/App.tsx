import { lazy, Suspense, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AnimatePresence, motion } from 'framer-motion';
import Navbar from './components/Navbar';
import HeroPage from './components/HeroPage';
import AuthPages from './components/AuthPages';
import CareerExplorer from './components/CareerExplorer';
import SkillAnalysis from './components/SkillAnalysis';
import Dashboard from './components/Dashboard';
import ChatWidget from './components/ChatWidget';
import { PageSkeleton } from './components/Skeletons';
import { useAuth } from './stores/AuthContext';

// Heavy modules — lazy-loaded so they don't bloat the initial bundle.
const MarketPulse = lazy(() => import('./components/MarketPulse'));
const AdminPanel = lazy(() => import('./components/AdminPanel'));
import { useContent } from './stores/ContentContext';
import type { SkillGapResult } from './types/domain';
import { Loader2 } from 'lucide-react';

export type Page = 'home' | 'login' | 'register' | 'explore' | 'analyze' | 'dashboard' | 'market' | 'admin';

export default function App() {
  const { t } = useTranslation();
  const { user, loading: authLoading } = useAuth();
  const { bundle, loading: contentLoading, error } = useContent();
  const [currentPage, setCurrentPage] = useState<Page>('home');
  const [selectedCareer, setSelectedCareer] = useState<string>('');
  const [analysisResult, setAnalysisResult] = useState<SkillGapResult | null>(null);

  const handleNavigate = (page: string) => {
    setCurrentPage(page as Page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [currentPage]);

  if (authLoading || contentLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0e1a]">
        <Loader2 className="h-8 w-8 animate-spin text-primary-400" aria-label={t('common.loading')} />
      </div>
    );
  }

  if (error || !bundle) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0a0e1a] p-6 text-center">
        <p className="text-rose-400 mb-2">{t('common.error')}</p>
        <p className="text-slate-400 text-sm mb-4">{error}</p>
        <button
          onClick={() => location.reload()}
          className="px-4 py-2 rounded-lg bg-primary-500 text-white text-sm"
        >
          {t('common.retry')}
        </button>
      </div>
    );
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'home':
        return <HeroPage onNavigate={handleNavigate} />;
      case 'login':
        return <AuthPages mode="login" onNavigate={handleNavigate} />;
      case 'register':
        return <AuthPages mode="register" onNavigate={handleNavigate} />;
      case 'explore':
        return <CareerExplorer onNavigate={handleNavigate} onSelectCareer={setSelectedCareer} />;
      case 'analyze':
        return (
          <SkillAnalysis
            onNavigate={handleNavigate}
            selectedCareer={selectedCareer}
            onSelectCareer={setSelectedCareer}
            onAnalysisComplete={setAnalysisResult}
          />
        );
      case 'dashboard':
        return (
          <Dashboard
            selectedCareer={selectedCareer}
            analysisResult={analysisResult}
            onNavigate={handleNavigate}
          />
        );
      case 'market':
        return (
          <Suspense fallback={<PageSkeleton variant="market" />}>
            <MarketPulse onNavigate={handleNavigate} onSelectCareer={setSelectedCareer} />
          </Suspense>
        );
      case 'admin':
        return (
          <Suspense fallback={<PageSkeleton variant="admin" />}>
            <AdminPanel onNavigate={handleNavigate} />
          </Suspense>
        );
      default:
        return <HeroPage onNavigate={handleNavigate} />;
    }
  };

  return (
    <div className="min-h-screen bg-[#0a0e1a]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:start-2 focus:z-[100] focus:rounded-lg focus:bg-primary-500 focus:px-3 focus:py-1.5 focus:text-sm focus:text-white"
      >
        Skip to main content
      </a>
      <Navbar currentPage={currentPage} onNavigate={handleNavigate} isLoggedIn={!!user} userName={user?.name ?? ''} />
      <main id="main-content">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentPage}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.25, ease: 'easeOut' }}
          >
            {renderPage()}
          </motion.div>
        </AnimatePresence>
      </main>
      <ChatWidget onNavigate={handleNavigate} onSelectCareer={setSelectedCareer} />
    </div>
  );
}
