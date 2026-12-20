import { useState } from 'react';
import { api } from '../lib/api';

interface SettingsViewProps {
  theme: 'light' | 'dark';
  fontScale: number;
  highContrast: boolean;
  madaMode: 'standalone_local' | 'connected';
  aiAvailable: boolean;
  onUpdate: (next: { theme: 'light' | 'dark'; fontScale: number; highContrast: boolean }) => void;
}

export function SettingsView({
  theme,
  fontScale,
  highContrast,
  madaMode,
  aiAvailable,
  onUpdate,
}: SettingsViewProps) {
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (next: { theme: 'light' | 'dark'; fontScale: number; highContrast: boolean }) => {
    onUpdate(next);
    setSaving(true);
    setSavedNotice(false);
    try {
      await api.saveSettings(next);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <header className="space-y-1.5">
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          الإعدادات والخصوصية
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          خصّص مظهر القراءة وحجم الخط وإعدادات إتاحة الوصول لتناسبك.
        </p>
      </header>

      <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-base text-slate-900 dark:text-white">المظهر</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">التبديل بين الوضع الفاتح والوضع الداكن المريح للقراءة.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleSave({ theme: 'light', fontScale, highContrast })}
              className={`px-3.5 py-2 rounded-lg border text-sm font-medium ${
                theme === 'light'
                  ? 'bg-[#e6f0f2] border-[#134e5e] text-[#0e3d4a]'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              فاتح
            </button>
            <button
              type="button"
              onClick={() => handleSave({ theme: 'dark', fontScale, highContrast })}
              className={`px-3.5 py-2 rounded-lg border text-sm font-medium ${
                theme === 'dark'
                  ? 'bg-[#1f343c] border-[#5eaec2] text-white'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              داكن
            </button>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="font-scale-range" className="font-semibold text-base text-slate-900 dark:text-white">
              حجم الخط
            </label>
            <span className="font-mono text-sm tabular-nums text-slate-600 dark:text-slate-300">
              {Math.round(fontScale * 100)}%
            </span>
          </div>
          <input
            id="font-scale-range"
            type="range"
            min={0.9}
            max={1.2}
            step={0.05}
            value={fontScale}
            onChange={(e) => handleSave({ theme, fontScale: Number(e.target.value), highContrast })}
            className="w-full accent-[#134e5e]"
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            يُطبَّق الحجم فوراً على نصوص الأسئلة والشروحات لتسهيل القراءة على جميع الشاشات.
          </p>
        </div>

        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold text-base text-slate-900 dark:text-white">تباين أعلى للتركيز</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">تعزيز وضوح الحدود والنصوص عند القراءة المطولة.</p>
          </div>
          <input
            type="checkbox"
            checked={highContrast}
            onChange={(e) => handleSave({ theme, fontScale, highContrast: e.target.checked })}
            aria-label="تفعيل التباين العالي"
            className="w-5 h-5 accent-[#134e5e] cursor-pointer"
          />
        </div>

        {savedNotice && !saving && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400">تم حفظ الإعدادات بنجاح.</p>
        )}
      </section>

      <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-3 text-sm text-slate-700 dark:text-slate-300">
        <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
          الخصوصية والتكامل المستقبلي
        </h2>
        <p className="leading-relaxed">
          تُحفَظ رموز الجلسة مؤقتاً في ذاكرة التطبيق فقط ولا تُخزَّن في مساحة التخزين المحلية للمتصفح. لا يجمع التطبيق أي بيانات شخصية غير ضرورية عن الطلاب.
        </p>
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1 text-xs text-slate-600 dark:text-slate-400">
          <div>اللغة النشطة: العربية (RTL) — لن تُفعَّل واجهة إنجليزية إلا بعد دعمها بالكامل.</div>
          <div>وضع التكامل مع مدى أكاديمي: {madaMode === 'standalone_local' ? 'تشغيل مستقل (جاهز للربط عبر /api/learning/v1)' : 'متصل'}.</div>
          <div>الشرح الذكي المساعد (Gemini): {aiAvailable ? 'متاح على الخادم عند الطلب' : 'غير مفعّل حالياً (التعلم الأساسي يعمل بالكامل بدونه)'}.</div>
        </div>
      </section>
    </div>
  );
}
