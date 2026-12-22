import { Bookmark, BookOpenCheck, PlayCircle, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PublicQuestion, SemesterId } from '../../shared/types';
import { api, type EnrichedCurriculum } from '../lib/api';
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  SEMESTER_SHORT_LABELS,
  SOURCE_CLASSIFICATION_LABELS,
} from '../lib/labels';

interface QuestionBankViewProps {
  curriculum: EnrichedCurriculum;
  onPracticeQuestion: (question: PublicQuestion) => void;
  onOpenSolvedQuestions?: () => void;
}

export function QuestionBankView({ curriculum, onPracticeQuestion, onOpenSolvedQuestions }: QuestionBankViewProps) {
  const [semesterId, setSemesterId] = useState<'' | SemesterId>('');
  const [unitId, setUnitId] = useState('');
  const [lessonId, setLessonId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [type, setType] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [source, setSource] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const unitsForSemester = semesterId
    ? curriculum.units.filter((u) => u.semesterId === semesterId)
    : curriculum.units;

  const lessonsForUnit = unitId
    ? unitsForSemester.find((u) => u.id === unitId)?.lessons ?? []
    : unitsForSemester.flatMap((u) => u.lessons);

  const topicsForLesson = lessonId
    ? lessonsForUnit.find((l) => l.id === lessonId)?.topics ?? []
    : [];

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getQuestions({
          semesterId: semesterId || undefined,
          unitId: unitId || undefined,
          lessonId: lessonId || undefined,
          topicId: topicId || undefined,
          type: type || undefined,
          difficulty: difficulty || undefined,
          source: source || undefined,
          status: status || undefined,
          search: search.trim() || undefined,
        });
        if (active) {
          setQuestions(res.questions);
          setTotal(res.total);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'تعذر تحميل بنك الأسئلة.');
      } finally {
        if (active) setLoading(false);
      }
    };
    const timer = setTimeout(load, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [semesterId, unitId, lessonId, topicId, type, difficulty, source, status, search]);

  const handleToggleBookmark = async (qId: string) => {
    try {
      const res = await api.toggleBookmark(qId);
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === qId
            ? {
                ...q,
                userStatus: {
                  answered: q.userStatus?.answered ?? false,
                  lastCorrect: q.userStatus?.lastCorrect ?? null,
                  attemptCount: q.userStatus?.attemptCount ?? 0,
                  needsRevision: q.userStatus?.needsRevision ?? false,
                  bookmarked: res.bookmarked,
                },
              }
            : q
        )
      );
    } catch {
      // Ignore silent UI toggle failure
    }
  };

  const hasFilters = Boolean(semesterId || unitId || lessonId || topicId || type || difficulty || source || status || search);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            بنك الأسئلة الشامل
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            تصفّح أسئلة الفصلين الأول والثاني حسب الفصل والوحدة والدرس والموضوع والنوع والمصدر. لا تُكشف الإجابات الصحيحة في المعاينة قبل المحاولة.
          </p>
        </div>
        {onOpenSolvedQuestions && (
          <button
            type="button"
            onClick={onOpenSolvedQuestions}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/35 dark:hover:bg-emerald-950/55 border border-emerald-300 dark:border-emerald-800 text-sm font-semibold text-emerald-900 dark:text-emerald-200 whitespace-nowrap shrink-0"
          >
            <BookOpenCheck className="w-4 h-4" />
            <span>عرض الأسئلة المحلولة بالشرح</span>
          </button>
        )}
      </header>

      {/* Filter Bar */}
      <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث داخل نصوص الأسئلة (مثلاً: بلطة ليمان، الهكسوس، وعد بلفور، معاهدة قادش)..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-sm text-slate-900 dark:text-white outline-none focus:border-[#134e5e]"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-sm">
          <select
            aria-label="الفصل الدراسي"
            value={semesterId}
            onChange={(e) => {
              setSemesterId(e.target.value as '' | SemesterId);
              setUnitId('');
              setLessonId('');
              setTopicId('');
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white"
          >
            <option value="">كلا الفصلين الدراسيين</option>
            <option value="sem1">الفصل الدراسي الأول</option>
            <option value="sem2">الفصل الدراسي الثاني</option>
          </select>

          <select
            aria-label="الوحدة"
            value={unitId}
            onChange={(e) => {
              setUnitId(e.target.value);
              setLessonId('');
              setTopicId('');
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white"
          >
            <option value="">كل الوحدات</option>
            {unitsForSemester.map((u) => (
              <option key={u.id} value={u.id}>
                {!semesterId ? `${SEMESTER_SHORT_LABELS[u.semesterId]} · ` : ''}الوحدة {u.order}: {u.title}
              </option>
            ))}
          </select>

          <select
            aria-label="الدرس"
            value={lessonId}
            onChange={(e) => {
              setLessonId(e.target.value);
              setTopicId('');
            }}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white"
          >
            <option value="">كل الدروس</option>
            {lessonsForUnit.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
              </option>
            ))}
          </select>

          <select
            aria-label="الموضوع"
            value={topicId}
            disabled={!lessonId}
            onChange={(e) => setTopicId(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white disabled:opacity-50"
          >
            <option value="">{lessonId ? 'كل الموضوعات' : 'اختر درساً أولاً'}</option>
            {topicsForLesson.map((tp) => (
              <option key={tp.id} value={tp.id}>
                {tp.title}
              </option>
            ))}
          </select>

          <select
            aria-label="نوع السؤال"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white"
          >
            <option value="">كل الأنواع</option>
            {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="مستوى الصعوبة"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white"
          >
            <option value="">كل المستويات</option>
            {Object.entries(DIFFICULTY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="المصدر"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white"
          >
            <option value="">كل المصادر</option>
            <option value="original">أسئلة الملف التكميلي الأصلية (ف1)</option>
            <option value="official_textbook">كتاب الطالب الرسمي (ف2)</option>
            <option value="assessment">كتاب الأداءات والتقييمات الرسمي (ف1)</option>
            <option value="additional">أسئلة إضافية مستخلصة</option>
          </select>

          <select
            aria-label="الحالة"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white"
          >
            <option value="">كل الحالات</option>
            <option value="unanswered">لم يُجَب عنه</option>
            <option value="answered">تمت الإجابة</option>
            <option value="correct">صحيح آخر مرة</option>
            <option value="incorrect">خطأ آخر مرة</option>
            <option value="needs_revision">يحتاج مراجعة</option>
            <option value="bookmarked">محفوظ</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            النتائج: <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">{total}</strong> سؤالاً
          </span>
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSemesterId('');
                setUnitId('');
                setLessonId('');
                setTopicId('');
                setType('');
                setDifficulty('');
                setSource('');
                setStatus('');
                setSearch('');
              }}
              className="text-[#134e5e] dark:text-[#7ac2d4] font-semibold hover:underline"
            >
              مسح عوامل التصفية
            </button>
          )}
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Results List (No answers exposed!) */}
      <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">جارٍ تحميل الأسئلة...</div>
        ) : questions.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            لا توجد أسئلة مطابقة للبحث الحالي. جرّب تعديل عوامل التصفية.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {questions.map((q) => {
              const bm = Boolean(q.userStatus?.bookmarked);
              const statusText = q.userStatus?.answered
                ? q.userStatus.lastCorrect === true
                  ? 'صحيح'
                  : q.userStatus.lastCorrect === false
                    ? 'يحتاج إعادة'
                    : 'مقالي مُرسَل'
                : 'جديد';
              return (
                <li
                  key={q.id}
                  className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/60 dark:hover:bg-slate-800/30"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-white leading-relaxed">
                      {q.prompt}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold text-[#b5652b] dark:text-[#e59862]">
                        {SEMESTER_SHORT_LABELS[q.semesterId] ?? q.semesterId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{QUESTION_TYPE_LABELS[q.type]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{DIFFICULTY_LABELS[q.difficulty]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{SOURCE_CLASSIFICATION_LABELS[q.sourceClassification]}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{q.sourcePageRef}</span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          q.userStatus?.lastCorrect === false
                            ? 'text-amber-700 dark:text-amber-300 font-medium'
                            : q.userStatus?.lastCorrect === true
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : ''
                        }
                      >
                        {statusText}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleToggleBookmark(q.id)}
                      aria-label={bm ? 'إزالة من المحفوظات' : 'حفظ السؤال'}
                      className={`p-2 rounded-lg border border-slate-200 dark:border-slate-700 ${
                        bm
                          ? 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200'
                          : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Bookmark className="w-4 h-4" fill={bm ? 'currentColor' : 'none'} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPracticeQuestion(q)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
                    >
                      <PlayCircle className="w-4 h-4" />
                      <span>حل السؤال</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
