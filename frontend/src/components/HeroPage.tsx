import { ArrowRight, Sparkles, Target, Zap, BookOpen, TrendingUp, Users, CheckCircle2, Languages, MessageCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { useContent } from '../stores/ContentContext';

const reveal = {
  initial: { opacity: 0, y: 20 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-50px' },
  transition: { duration: 0.45, ease: 'easeOut' as const },
};

interface HeroPageProps {
  onNavigate: (page: string) => void;
}

export default function HeroPage({ onNavigate }: HeroPageProps) {
  const { t } = useTranslation();
  const { bundle } = useContent();

  const stats = [
    { value: `${bundle ? Object.keys(bundle.skills).length : 0}+`, label: t('stats.skills'), icon: Target },
    { value: `${bundle ? bundle.resources.length : 0}+`, label: t('stats.resources'), icon: BookOpen },
    { value: `${bundle ? bundle.careers.length : 0}+`, label: t('stats.careers'), icon: TrendingUp },
    { value: 'AI', label: t('stats.ai'), icon: Zap },
  ];

  return (
    <div className="relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 bg-grid" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[600px] bg-gradient-to-b from-primary-500/10 via-accent-500/5 to-transparent rounded-full blur-3xl" />
      <div className="absolute top-40 -left-20 w-72 h-72 bg-primary-500/10 rounded-full blur-3xl animate-float" />
      <div
        className="absolute top-60 -right-20 w-72 h-72 bg-accent-500/10 rounded-full blur-3xl animate-float"
        style={{ animationDelay: '3s' }}
      />

      {/* Hero Section */}
      <section className="relative pt-32 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-card text-sm text-primary-300 mb-8">
            <Sparkles className="w-4 h-4" />
            <span>{t('app.tagline')}</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold leading-tight mb-6">
            {t('hero.headline.line1')}{' '}
            <span className="gradient-text">{t('hero.headline.gap')}</span>
            <br />
            {t('hero.headline.line2')}
          </h1>

          <p className="text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto mb-10 leading-relaxed">
            {t('hero.subtitle')}
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
            <button
              onClick={() => onNavigate('register')}
              className="group w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-primary-500 to-accent-500 text-white font-semibold rounded-xl hover:opacity-90 transition-all flex items-center justify-center gap-2 animate-pulse-glow"
            >
              {t('hero.cta.primary')}
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 rtl:rotate-180 transition-transform" />
            </button>
            <button
              onClick={() => onNavigate('explore')}
              className="w-full sm:w-auto px-8 py-4 glass-card text-slate-300 font-semibold rounded-xl hover:bg-white/10 transition-all"
            >
              {t('hero.cta.secondary')}
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 max-w-3xl mx-auto">
            {stats.map((stat, i) => (
              <div key={i} className="glass-card rounded-xl p-4 hover:border-primary-500/30 transition-colors">
                <stat.icon className="w-5 h-5 text-primary-400 mx-auto mb-2" />
                <div className="text-2xl font-bold text-white">{stat.value}</div>
                <div className="text-xs text-slate-400">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <motion.section className="relative py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto" {...reveal}>
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">
            {t('how.title')} <span className="gradient-text">{t('how.titleAccent')}</span> {t('how.titleEnd')}
          </h2>
          <p className="text-slate-400 max-w-lg mx-auto">{t('how.subtitle')}</p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
          {[
            {
              step: '01',
              title: t('how.step1.title'),
              description: t('how.step1.desc'),
              icon: Target,
              color: 'from-blue-500 to-cyan-500',
            },
            {
              step: '02',
              title: t('how.step2.title'),
              description: t('how.step2.desc'),
              icon: Users,
              color: 'from-purple-500 to-pink-500',
            },
            {
              step: '03',
              title: t('how.step3.title'),
              description: t('how.step3.desc'),
              icon: Sparkles,
              color: 'from-amber-500 to-orange-500',
            },
          ].map((item, i) => (
            <motion.div
              key={i}
              className="relative group"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.45, ease: 'easeOut', delay: i * 0.08 }}
            >
              {i < 2 && (
                <div className="hidden md:block absolute top-12 ltr:left-full rtl:right-full w-full h-0.5 bg-gradient-to-r from-slate-700 to-transparent z-0" />
              )}
              <div className="glass-card rounded-2xl p-8 hover:border-primary-500/30 transition-all duration-300 hover:-translate-y-1 relative z-10">
                <div className={`w-14 h-14 rounded-xl bg-gradient-to-br ${item.color} flex items-center justify-center mb-6`}>
                  <item.icon className="w-7 h-7 text-white" />
                </div>
                <div className="text-xs font-mono text-slate-500 mb-2">STEP {item.step}</div>
                <h3 className="text-xl font-bold text-white mb-3">{item.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{item.description}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* Features */}
      <motion.section className="relative py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto" {...reveal}>
        <div className="text-center mb-16">
          <h2 className="text-3xl sm:text-4xl font-bold mb-4">
            {t('why.title')} <span className="gradient-text">{t('why.titleAccent')}</span>
          </h2>
        </div>

        <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          {[
            { title: t('why.feature1.title'), desc: t('why.feature1.desc'), icon: Zap },
            { title: t('why.feature2.title'), desc: t('why.feature2.desc'), icon: TrendingUp },
            { title: t('why.feature3.title'), desc: t('why.feature3.desc'), icon: BookOpen },
            { title: t('why.feature4.title'), desc: t('why.feature4.desc'), icon: CheckCircle2 },
            { title: t('why.feature5.title'), desc: t('why.feature5.desc'), icon: Languages },
            { title: t('why.feature6.title'), desc: t('why.feature6.desc'), icon: MessageCircle },
          ].map((f, i) => (
            <motion.div
              key={i}
              className="glass-card rounded-2xl p-6 flex gap-4 hover:border-primary-500/20 transition-all duration-300"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-50px' }}
              transition={{ duration: 0.4, ease: 'easeOut', delay: i * 0.05 }}
            >
              <div className="w-12 h-12 rounded-xl bg-primary-500/10 flex-shrink-0 flex items-center justify-center">
                <f.icon className="w-6 h-6 text-primary-400" />
              </div>
              <div>
                <h3 className="font-bold text-white mb-1">{f.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{f.desc}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </motion.section>

      {/* CTA */}
      <section className="relative py-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <h2 className="text-3xl sm:text-4xl font-bold mb-4">
          {t('cta.ready')} <span className="gradient-text">{t('cta.readyAccent')}</span>
        </h2>
        <p className="text-slate-400 max-w-md mx-auto mb-8">{t('cta.subtitle')}</p>
        <button
          onClick={() => onNavigate('register')}
          className="px-8 py-4 bg-gradient-to-r from-primary-500 to-accent-500 text-white font-semibold rounded-xl hover:opacity-90 transition-all inline-flex items-center gap-2"
        >
          {t('cta.button')} <ArrowRight className="w-5 h-5 rtl:rotate-180" />
        </button>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/50 py-8 px-4 text-center">
        <p className="text-sm text-slate-500">
          {t('footer.copyright', { year: new Date().getFullYear() })}
        </p>
      </footer>
    </div>
  );
}
