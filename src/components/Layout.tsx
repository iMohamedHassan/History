import { BookOpen, Menu, Moon, Sun, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';

export type AppRoute =
  | 'dashboard'
  | 'curriculum'
  | 'lesson'
  | 'practice'
  | 'bank'
  | 'exams'
  | 'mistakes'
  | 'bookmarks'
  | 'progress'
  | 'settings'
  | 'admin';

interface LayoutProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  onContinueLearning: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  openMistakesCount: number;
  children: ReactNode;
}

const PRIMARY_NAV: Array<{ route: AppRoute; label: string }> = [
  { route: 'dashboard', label: 'الرئيسية' },
  { route: 'curriculum', label: 'المنهج' },
  { route: 'bank', label: 'بنك الأسئلة' },
  { route: 'exams', label: 'الاختبارات' },
  { route: 'mistakes', label: 'دفتر الأخطاء' },
];

const SECONDARY_NAV: Array<{ route: AppRoute; label: string }> = [
  { route: 'bookmarks', label: 'المحفوظات' },
  { route: 'progress', label: 'التقدم والتحليلات' },
  { route: 'settings', label: 'الإعدادات' },
  { route: 'admin', label: 'الإدارة والمصادر' },
];

export function Layout({
  currentRoute,
  onNavigate,
  onContinueLearning,
  theme,
  onToggleTheme,
  openMistakesCount,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isNavActive = (route: AppRoute) => {
    if (route === 'curriculum' && (currentRoute === 'lesson' || currentRoute === 'practice')) return true;
    return currentRoute === route;
  };

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f8] text-[#172125] dark:bg-[#0d1417] dark:text-[#edf2f4] transition-colors">
      {/* Strict 3-zone RTL top navigation bar */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#141e22]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap group focus-visible:outline-2"
            aria-label="العودة إلى الرئيسية"
          >
            <span className="w-8 h-8 rounded-lg bg-[#134e5e] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-[#134e5e] dark:text-[#e6f0f2]">
              مدى التاريخ
            </span>
          </button>

          {/* Zone 2: 5 Primary Single-Line Links */}
          <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-1">
            {PRIMARY_NAV.map((item) => {
              const active = isNavActive(item.route);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`px-3 py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-[#134e5e] text-[#134e5e] dark:border-[#5eaec2] dark:text-[#edf2f4]'
                      : 'border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.route === 'mistakes' && openMistakesCount > 0 && (
                    <span className="mr-1.5 text-xs font-mono tabular-nums text-[#b5652b] dark:text-[#e59862]">
                      ({openMistakesCount})
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Theme Toggle + 1 Primary Action + Mobile Menu */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
            </button>

            <button
              type="button"
              onClick={onContinueLearning}
              className="hidden sm:inline-flex items-center px-4 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm font-semibold whitespace-nowrap shrink-0 transition-colors"
            >
              متابعة التعلم
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="فتح القائمة"
              aria-expanded={mobileOpen}
              className="md:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="md:hidden bg-white dark:bg-[#141e22] border-b border-slate-200 dark:border-slate-800 px-4 py-3 shadow-lg">
            <div className="flex flex-col gap-1">
              {[...PRIMARY_NAV, ...SECONDARY_NAV].map((item) => {
                const active = isNavActive(item.route);
                return (
                  <button
                    key={item.route}
                    type="button"
                    onClick={() => handleNav(item.route)}
                    className={`w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-[#e6f0f2] text-[#134e5e] dark:bg-[#1f343c] dark:text-[#edf2f4]'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    {item.label}
                    {item.route === 'mistakes' && openMistakesCount > 0 && (
                      <span className="mr-1.5 font-mono text-xs tabular-nums text-[#b5652b] dark:text-[#e59862]">
                        ({openMistakesCount})
                      </span>
                    )}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onContinueLearning();
                }}
                className="mt-2 w-full py-2.5 rounded-lg bg-[#134e5e] text-white text-sm font-semibold"
              >
                متابعة التعلم
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">{children}</main>

      {/* Quiet Secondary Navigation Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141e22]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {SECONDARY_NAV.map((item) => (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`whitespace-nowrap transition-colors ${
                  currentRoute === item.route
                    ? 'text-[#134e5e] dark:text-[#5eaec2] font-semibold'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            البكالوريا المصرية · الصف الثاني الثانوي · التاريخ الوطني · <span dir="ltr" className="bidi-isolate inline-block">2026–2027</span>
          </p>
        </div>
      </footer>
    </div>
  );
}
