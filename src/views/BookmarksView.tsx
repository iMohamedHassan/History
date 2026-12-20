import { Bookmark, PlayCircle, Search, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PublicQuestion, SemesterId } from '../../shared/types';
import { api } from '../lib/api';
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS, SEMESTER_SHORT_LABELS } from '../lib/labels';

interface BookmarksViewProps {
  onPracticeQuestion: (question: PublicQuestion) => void;
}

export function BookmarksView({ onPracticeQuestion }: BookmarksViewProps) {
  const [semesterFilter, setSemesterFilter] = useState<'all' | SemesterId>('all');
  const [items, setItems] = useState<Array<{ createdAt: string; question: PublicQuestion }>>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getBookmarks(semesterFilter === 'all' ? undefined : semesterFilter)
      .then((res) => {
        if (active) setItems(res.items);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [semesterFilter]);

  const handleRemove = async (qId: string) => {
    await api.toggleBookmark(qId);
    setItems((prev) => prev.filter((i) => i.question.id !== qId));
  };

  const filtered = search.trim()
    ? items.filter((i) => i.question.prompt.includes(search.trim()))
    : items;

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          الأسئلة المحفوظة
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          قائمة الأسئلة التي حفظتها للعودة إليها قبل الاختبارات.
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-xl">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث في المحفوظات..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#141e22] text-sm"
          />
        </div>
        <select
          aria-label="تصفية حسب الفصل الدراسي"
          value={semesterFilter}
          onChange={(e) => setSemesterFilter(e.target.value as 'all' | SemesterId)}
          className="px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#141e22] text-sm"
        >
          <option value="all">كلا الفصلين الدراسيين</option>
          <option value="sem1">الفصل الدراسي الأول</option>
          <option value="sem2">الفصل الدراسي الثاني</option>
        </select>
      </div>

      {loading ? (
        <div className="py-10 text-center text-sm text-slate-500">جارٍ تحميل المحفوظات...</div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-2">
          <Bookmark className="w-10 h-10 text-slate-400 mx-auto" />
          <p className="font-display font-bold text-lg text-slate-900 dark:text-white">
            لا توجد أسئلة محفوظة
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            استخدم زر "حفظ" أثناء التدريب أو في بنك الأسئلة لإضافة الأسئلة المهمة هنا.
          </p>
        </div>
      ) : (
        <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
          {filtered.map(({ question: q }) => (
            <div key={q.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 flex-1 min-w-0">
                <p className="font-medium text-base text-slate-900 dark:text-white">{q.prompt}</p>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-[#b5652b] dark:text-[#e59862]">
                    {SEMESTER_SHORT_LABELS[q.semesterId] ?? q.semesterId}
                  </span>
                  {' · '}{QUESTION_TYPE_LABELS[q.type]} · {DIFFICULTY_LABELS[q.difficulty]} · {q.sourcePageRef}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleRemove(q.id)}
                  aria-label="إزالة من المحفوظات"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onPracticeQuestion(q)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs sm:text-sm font-semibold"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>حل السؤال</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
