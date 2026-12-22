import { BookOpen, LogOut, Menu, Moon, Settings, Sun, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { UserProfile } from '../../shared/types';

export type AppRoute =
  | 'dashboard'
  | 'curriculum'
  | 'lesson'
  | 'topic'
  | 'practice'
  | 'bank'
  | 'solved'
  | 'exams'
  | 'mistakes'
  | 'bookmarks'
  | 'progress'
  | 'settings';

interface LayoutProps {
  currentRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  user: UserProfile;
  onLogout: () => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  openMistakesCount: number;
  children: ReactNode;
}

// Primary student navigation links — ZERO admin links in student UI
const PRIMARY_NAV: Array<{ route: AppRoute; label: string }> = [
  { route: 'dashboard', label: 'الرئيسية' },
  { route: 'curriculum', label: 'المنهج' },
  { route: 'solved', label: 'الأسئلة المحلولة' },
  { route: 'exams', label: 'الاختبارات' },
  { route: 'mistakes', label: 'دفتر الأخطاء' },
  { route: 'bookmarks', label: 'المحفوظات' },
  { route: 'progress', label: 'التقدم' },
];

export function Layout({
  currentRoute,
  onNavigate,
  user,
  onLogout,
  theme,
  onToggleTheme,
  openMistakesCount,
  children,
}: LayoutProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const isNavActive = (route: AppRoute) => {
    if (
      route === 'curriculum' &&
      (currentRoute === 'lesson' || currentRoute === 'topic' || currentRoute === 'practice' || currentRoute === 'bank')
    ) {
      return true;
    }
    return currentRoute === route;
  };

  const handleNav = (route: AppRoute) => {
    onNavigate(route);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f8] text-[#172125] dark:bg-[#0d1417] dark:text-[#edf2f4] transition-colors">
      {/* Clean RTL Student Header */}
      <header className="sticky top-0 z-40 h-16 bg-white/95 dark:bg-[#141e22]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Zone 1: Neutral Standalone Wordmark */}
          <button
            type="button"
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 shrink-0 whitespace-nowrap focus-visible:outline-2"
            aria-label="العودة إلى الرئيسية"
          >
            <span className="w-8 h-8 rounded-lg bg-[#134e5e] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </span>
            <span className="font-display font-bold text-lg tracking-tight text-[#134e5e] dark:text-[#e6f0f2]">
              التاريخ الوطني
            </span>
          </button>

          {/* Zone 2: Student Primary Links */}
          <nav aria-label="التنقل الرئيسي" className="hidden lg:flex items-center gap-0.5">
            {PRIMARY_NAV.map((item) => {
              const active = isNavActive(item.route);
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`px-2.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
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

          {/* Zone 3: Quiet Utilities (Theme, Settings, Sign Out) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="hidden xl:inline text-xs text-slate-500 dark:text-slate-400 max-w-36 truncate ml-1">
              {user.displayName}
            </span>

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
              onClick={() => handleNav('settings')}
              aria-label="الإعدادات"
              className={`hidden sm:inline-flex p-2 rounded-lg transition-colors ${
                currentRoute === 'settings'
                  ? 'bg-[#e6f0f2] text-[#134e5e] dark:bg-[#1f343c] dark:text-[#5eaec2]'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Settings className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={onLogout}
              aria-label="تسجيل الخروج"
              title="تسجيل الخروج"
              className="hidden sm:inline-flex p-2 rounded-lg text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-4.5 h-4.5" />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="فتح القائمة"
              aria-expanded={mobileOpen}
              className="lg:hidden p-2 rounded-lg text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-white dark:bg-[#141e22] border-b border-slate-200 dark:border-slate-800 px-4 py-3 shadow-lg">
            <div className="px-3 py-2 mb-1 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-100 dark:border-slate-800">
              {user.displayName}
            </div>
            <div className="flex flex-col gap-1">
              {PRIMARY_NAV.map((item) => {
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
                onClick={() => handleNav('settings')}
                className="w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                الإعدادات
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onLogout();
                }}
                className="w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/30"
              >
                تسجيل الخروج
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">{children}</main>

      {/* Quiet Student Footer (ZERO admin links) */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#141e22]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <button
              type="button"
              onClick={() => handleNav('curriculum')}
              className="hover:text-slate-900 dark:hover:text-white"
            >
              المنهج الدراسي
            </button>
            <button
              type="button"
              onClick={() => handleNav('bank')}
              className="hover:text-slate-900 dark:hover:text-white"
            >
              بنك الأسئلة
            </button>
            <button
              type="button"
              onClick={() => handleNav('solved')}
              className="hover:text-slate-900 dark:hover:text-white"
            >
              الأسئلة المحلولة
            </button>
            <button
              type="button"
              onClick={() => handleNav('settings')}
              className="hover:text-slate-900 dark:hover:text-white"
            >
              الإعدادات والخصوصية
            </button>
          </div>
          <p>
            البكالوريا المصرية · الصف الثاني الثانوي · التاريخ الوطني ·{' '}
            <span dir="ltr" className="bidi-isolate inline-block">
              2026–2027
            </span>
          </p>
        </div>
      </footer>
    </div>
  );
}
