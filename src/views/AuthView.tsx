import { BookOpen, LogIn, Moon, Sun, UserPlus } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { UserProfile } from '../../shared/types';
import { api, ApiError, type AuthConfigResponse } from '../lib/api';

interface AuthViewProps {
  config: AuthConfigResponse | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onAuthenticated: (user: UserProfile) => void;
}

export function AuthView({ config, theme, onToggleTheme, onAuthenticated }: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (mode === 'register') {
        const user = await api.registerStudent({ displayName, email, password });
        onAuthenticated(user);
      } else {
        const user = await api.loginStudent({ email, password });
        onAuthenticated(user);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'تعذر إتمام العملية. حاول مرة أخرى.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemo = async () => {
    setError(null);
    setBusy(true);
    try {
      const user = await api.initDemoStudent();
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'وضع التجربة غير متاح حالياً.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f8] text-[#172125] dark:bg-[#0d1417] dark:text-[#edf2f4]">
      <header className="h-16 px-4 sm:px-6 flex items-center justify-between max-w-6xl w-full mx-auto">
        <div className="flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-[#134e5e] text-white flex items-center justify-center">
            <BookOpen className="w-4.5 h-4.5" />
          </span>
          <span className="font-display font-bold text-lg text-[#134e5e] dark:text-[#e6f0f2]">
            التاريخ الوطني
          </span>
        </div>
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'التبديل إلى الوضع الفاتح' : 'التبديل إلى الوضع الداكن'}
          className="p-2 rounded-lg text-slate-600 hover:bg-white dark:text-slate-300 dark:hover:bg-[#141e22]"
        >
          {theme === 'dark' ? <Sun className="w-4.5 h-4.5" /> : <Moon className="w-4.5 h-4.5" />}
        </button>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-8">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Calm Academic Editorial Intro */}
          <div className="lg:col-span-6 space-y-5">
            <div className="inline-block border-r-2 border-[#b5652b] pr-3 text-xs font-semibold text-[#964f1d] dark:text-[#e59862]">
              البكالوريا المصرية · الصف الثاني الثانوي · الفصلان الأول والثاني
            </div>
            <h1 className="text-3xl sm:text-4xl font-display font-bold leading-tight text-slate-900 dark:text-white">
              ادرس التاريخ الوطني درساً بدرس، ثم أتقن كل موضوع بالتطبيق
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-prose">
              منصة تعليمية مستقلة تغطي العام الدراسي كاملاً (الفصل الأول والفصل الثاني) وفق التسلسل: الوحدة، ثم الدرس، ثم شرح كل موضوع بوضوح مع المفاهيم والتواريخ والمقارنات، تليها أسئلة متدرجة واختبارات ومراجعة للأخطاء.
            </p>
            <div className="grid grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 max-w-md">
              <div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#134e5e] dark:text-[#5eaec2]">6</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">وحدات في فصلين</div>
              </div>
              <div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#134e5e] dark:text-[#5eaec2]">24</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">درساً منظماً</div>
              </div>
              <div>
                <div className="text-xl font-bold font-mono tabular-nums text-[#134e5e] dark:text-[#5eaec2]">67</div>
                <div className="text-xs text-slate-500 dark:text-slate-400">موضوعاً تعليمياً</div>
              </div>
            </div>
          </div>

          {/* Real Student Login / Register Card */}
          <div className="lg:col-span-6 bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 shadow-sm">
            <div className="flex border-b border-slate-200 dark:border-slate-800 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-colors ${
                  mode === 'login'
                    ? 'border-[#134e5e] text-[#134e5e] dark:border-[#5eaec2] dark:text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`flex-1 pb-3 text-sm font-semibold border-b-2 transition-colors ${
                  mode === 'register'
                    ? 'border-[#134e5e] text-[#134e5e] dark:border-[#5eaec2] dark:text-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
                }`}
              >
                إنشاء حساب جديد
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                    الاسم الكامل
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    minLength={2}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="مثال: أحمد محمود"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1417] text-sm focus:border-[#134e5e] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  البريد الإلكتروني
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1417] text-sm text-left focus:border-[#134e5e] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                  كلمة المرور
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={6}
                  dir="ltr"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0d1417] text-sm text-left focus:border-[#134e5e] focus:outline-none"
                />
              </div>

              {error && (
                <div role="alert" className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-800 dark:text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                {mode === 'register' ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
                <span>{busy ? 'جاري التحقق...' : mode === 'register' ? 'إنشاء الحساب والمتابعة' : 'دخول إلى المنصة'}</span>
              </button>
            </form>

            {config?.demoEnabled && (
              <div className="mt-5 pt-5 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDemo}
                  className="w-full py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
                >
                  الدخول بوضع التجربة المحلي
                </button>
                <p className="mt-2 text-[11px] text-center text-slate-500 dark:text-slate-400">
                  حساب تجريبي متاح في بيئة التطوير فقط. لحفظ تقدمك الشخصي، أنشئ حسابك الخاص.
                </p>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
