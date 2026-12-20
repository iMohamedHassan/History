import { CheckCircle2, PlayCircle, RotateCcw } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { MistakeItem, SemesterId } from '../../shared/types';
import { api } from '../lib/api';
import { formatDateAr, QUESTION_TYPE_LABELS } from '../lib/labels';

interface MistakesViewProps {
  onStartMistakesPractice: (semesterId?: SemesterId) => void;
  onPracticeSingle: (question: MistakeItem['question']) => void;
}

export function MistakesView({ onStartMistakesPractice, onPracticeSingle }: MistakesViewProps) {
  const [semesterFilter, setSemesterFilter] = useState<'all' | SemesterId>('all');
  const [items, setItems] = useState<MistakeItem[]>([]);
  const [openCount, setOpenCount] = useState(0);
  const [clearedCount, setClearedCount] = useState(0);
  const [filter, setFilter] = useState<'open' | 'cleared' | 'all'>('open');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.getMistakes(semesterFilter === 'all' ? undefined : semesterFilter);
        if (active) {
          setItems(res.items);
          setOpenCount(res.openCount);
          setClearedCount(res.clearedCount);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'تعذر تحميل دفتر الأخطاء.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [semesterFilter]);

  const visible = items.filter((i) =>
    filter === 'open' ? !i.cleared : filter === 'cleared' ? i.cleared : true
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            دفتر الأخطاء
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
            يُحتفَظ بكل سؤال أخطأت فيه حتى تُثبت إتقانه بإجابتين صحيحتين مستقلتين (دون تلميح) بعد الخطأ.
          </p>
        </div>
        {openCount > 0 && (
          <button
            type="button"
            onClick={() => onStartMistakesPractice(semesterFilter === 'all' ? undefined : semesterFilter)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#b5652b] hover:bg-[#964f1d] text-white text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" />
            <span>ابدأ جلسة مراجعة الأخطاء ({openCount})</span>
          </button>
        )}
      </header>

      {/* Semester + Mastery Filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 text-sm">
        <div className="flex items-center gap-4">
          {[
            { key: 'open' as const, label: `تحتاج إتقاناً (${openCount})` },
            { key: 'cleared' as const, label: `تم إتقانها (${clearedCount})` },
            { key: 'all' as const, label: `الكل (${items.length})` },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`pb-3 border-b-2 font-medium transition-colors whitespace-nowrap ${
                filter === tab.key
                  ? 'border-[#134e5e] text-[#134e5e] dark:border-[#5eaec2] dark:text-white'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          aria-label="تصفية حسب الفصل الدراسي"
          value={semesterFilter}
          onChange={(e) => setSemesterFilter(e.target.value as 'all' | SemesterId)}
          className="mb-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22] text-xs"
        >
          <option value="all">كلا الفصلين الدراسيين</option>
          <option value="sem1">الفصل الدراسي الأول</option>
          <option value="sem2">الفصل الدراسي الثاني</option>
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">جارٍ تحميل دفتر الأخطاء...</div>
      ) : visible.length === 0 ? (
        <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-400 mx-auto" />
          <p className="font-display font-bold text-lg text-slate-900 dark:text-white">
            {filter === 'open' ? 'لا توجد أخطاء مفتوحة حالياً' : 'لا توجد عناصر في هذا القسم بعد'}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            أي سؤال موضوعي تخطئ فيه أثناء التدريب أو الاختبارات سيُضاف تلقائياً إلى هنا مع تفسيره ورابط إعادة التدريب.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((item) => (
            <article
              key={item.question.id}
              className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-semibold text-[#b5652b] dark:text-[#e59862]">{item.semesterTitle}</span>
                    {' · '}{item.lessonTitle} · {item.topicTitle} · {QUESTION_TYPE_LABELS[item.question.type]}
                  </div>
                  <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white leading-relaxed">
                    {item.question.prompt}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onPracticeSingle(item.question)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs sm:text-sm font-semibold shrink-0"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>إعادة الحل</span>
                </button>
              </div>

              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                <strong>الشرح:</strong> {item.explanation}
              </p>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>مرات الخطأ: <strong className="font-mono tabular-nums">{item.wrongCount}</strong></span>
                <span aria-hidden="true">·</span>
                <span>
                  إجابات صحيحة مستقلة لاحقة:{' '}
                  <strong className="font-mono tabular-nums">{item.subsequentCorrectCount}/2</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>{item.sourcePageRef}</span>
                <span aria-hidden="true">·</span>
                <span>{formatDateAr(item.lastWrongAt)}</span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
