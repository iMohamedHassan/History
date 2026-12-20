import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  ClipboardCheck,
  Clock,
  Play,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { DashboardSummary, SemesterId } from '../../shared/types';
import { api, ApiError } from '../lib/api';
import { formatDateAr } from '../lib/labels';

interface DashboardViewProps {
  onOpenCurriculum: (semesterId?: SemesterId) => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenTopic: (topicId: string) => void;
  onStartTopicPractice: (lessonId: string, topicId: string, label: string) => void;
  onOpenMistakes: () => void;
  onOpenExams: () => void;
  onOpenProgress: () => void;
}

export function DashboardView({
  onOpenCurriculum,
  onOpenLesson,
  onOpenTopic,
  onStartTopicPractice,
  onOpenMistakes,
  onOpenExams,
  onOpenProgress,
}: DashboardViewProps) {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getDashboard()
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'تعذر تحميل لوحة التعلم.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-40 bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800" />
          <div className="h-40 bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
        <p className="text-slate-700 dark:text-slate-200">{error || 'تعذر تحميل البيانات.'}</p>
      </div>
    );
  }

  const handleRecommendedAction = () => {
    const rec = data.recommendedNext;
    if (rec.actionType === 'review_mistakes') {
      onOpenMistakes();
    } else if (rec.actionType === 'practice_topic' && rec.lessonId && rec.topicId) {
      onStartTopicPractice(rec.lessonId, rec.topicId, rec.title);
    } else if (rec.actionType === 'lesson_assessment' && rec.lessonId) {
      onOpenLesson(rec.lessonId);
    } else if (rec.topicId) {
      onOpenTopic(rec.topicId);
    } else if (rec.lessonId) {
      onOpenLesson(rec.lessonId);
    } else {
      onOpenCurriculum(rec.semesterId);
    }
  };

  const readingProgressPct =
    data.totalTopicsCount > 0 ? Math.round((data.contentCompletedTopicsCount / data.totalTopicsCount) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Hero: Continue Learning (Single Primary Action) */}
      <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <div className="text-xs font-semibold text-[#b5652b] dark:text-[#e59862]">
            مرحباً، {data.user.displayName} · العام الدراسي <span dir="ltr" className="inline-block">{data.academicYear}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white leading-snug">
            {data.recommendedNext.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {data.recommendedNext.description}
          </p>
          {data.lastStudied && (
            <div className="text-xs text-slate-500 dark:text-slate-400">
              آخر موضوع درسته: {data.lastStudied.semesterTitle} — الوحدة {data.lastStudied.unitOrder} ({data.lastStudied.lessonTitle}) ·{' '}
              {formatDateAr(data.lastStudied.lastStudiedAt)}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={handleRecommendedAction}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm font-semibold transition-colors whitespace-nowrap"
          >
            {data.recommendedNext.actionType === 'practice_topic' ? (
              <Play className="w-4 h-4" />
            ) : data.recommendedNext.actionType === 'lesson_assessment' ? (
              <ClipboardCheck className="w-4 h-4" />
            ) : (
              <BookOpen className="w-4 h-4" />
            )}
            <span>متابعة التعلم</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenCurriculum()}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium whitespace-nowrap"
          >
            تصفح المنهج
          </button>
        </div>
      </section>

      {/* Combined Academic Year Progress Strip */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
            ملخص العام الدراسي كاملاً
          </h2>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            الفصل الأول والفصل الثاني معاً
          </span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">موضوعات تمت دراستها</div>
            <div className="text-2xl font-display font-bold font-mono tabular-nums text-[#134e5e] dark:text-[#5eaec2]">
              {data.contentCompletedTopicsCount}
              <span className="text-sm font-normal text-slate-400"> / {data.totalTopicsCount}</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">{readingProgressPct}% من محتوى العام</div>
          </div>

          <div className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">موضوعات مُتقَنة بالتطبيق</div>
            <div className="text-2xl font-display font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {data.masteredTopicsCount}
              <span className="text-sm font-normal text-slate-400"> / {data.totalTopicsCount}</span>
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">بعد حل أسئلة مستقلة صحيحة</div>
          </div>

          <div className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-1">
            <div className="text-xs text-slate-500 dark:text-slate-400">دقة الإجابات الموضوعية</div>
            <div className="text-2xl font-display font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {data.totalAttemptsCount > 0 ? `${data.overallAccuracyPercent}%` : '—'}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">
              {data.answeredUniqueCount} من {data.totalQuestions} سؤالاً
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenMistakes}
            className="text-right bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 hover:border-[#b5652b] rounded-xl p-5 space-y-1 transition-colors"
          >
            <div className="text-xs text-slate-500 dark:text-slate-400">دفتر الأخطاء المفتوحة</div>
            <div className="text-2xl font-display font-bold font-mono tabular-nums text-[#b5652b] dark:text-[#e59862]">
              {data.mistakesOpenCount}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400">عبر الفصلين الدراسيين</div>
          </button>
        </div>
      </section>

      {/* Two Separate Semester Cards */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
            الفصلان الدراسيان
          </h2>
          <button
            type="button"
            onClick={onOpenProgress}
            className="text-xs font-semibold text-[#134e5e] dark:text-[#5eaec2] hover:underline inline-flex items-center gap-1"
          >
            <span>التحليل التفصيلي</span>
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {data.bySemester.map((sem) => (
            <div
              key={sem.id}
              className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-[#b5652b] dark:text-[#e59862]">
                    {sem.officialPartLabel}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#134e5e] dark:text-[#5eaec2]">
                    {sem.completionPercent}% منجز
                  </span>
                </div>
                <h3 className="text-xl font-display font-bold text-slate-900 dark:text-white">
                  {sem.title}
                </h3>
                <div className="grid grid-cols-3 gap-3 text-xs pt-1">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">الوحدات / الدروس</div>
                    <div className="font-mono font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
                      {sem.totalUnits} / {sem.totalLessons}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">الموضوعات المقروءة</div>
                    <div className="font-mono font-bold tabular-nums text-[#134e5e] dark:text-[#5eaec2] mt-0.5">
                      {sem.contentCompletedTopics}/{sem.totalTopics}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">الدقة</div>
                    <div className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-0.5">
                      {sem.totalAttempts > 0 ? `${sem.accuracyPercent}%` : '—'}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>مُتقَن: {sem.masteredTopics}/{sem.totalTopics}</span>
                    <span className="font-mono tabular-nums">{sem.answeredQuestions}/{sem.totalQuestions} سؤال</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#134e5e] dark:bg-[#5eaec2] rounded-full transition-all"
                      style={{ width: `${sem.completionPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {sem.mistakesOpenCount > 0 ? `${sem.mistakesOpenCount} أخطاء مفتوحة` : 'لا توجد أخطاء مفتوحة'}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenCurriculum(sem.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs sm:text-sm font-semibold transition-colors"
                >
                  <span>فتح {sem.shortTitle}</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Weak Topics Across Both Semesters & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-[#b5652b] dark:text-[#e59862]" />
            <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">
              موضوعات تحتاج مراجعة (الفصلان)
            </h2>
          </div>

          {data.weakTopics.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              لا توجد موضوعات ضعيفة مسجلة حالياً. ابدأ بدراسة الموضوعات وحل أسئلتها لتظهر التوصيات المخصصة هنا.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.weakTopics.map((wt) => (
                <li key={wt.topicId} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenTopic(wt.topicId)}
                    className="text-right min-w-0 hover:text-[#134e5e] dark:hover:text-[#5eaec2]"
                  >
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {wt.topicTitle}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {wt.semesterTitle} · {wt.lessonTitle}
                    </div>
                  </button>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono text-sm font-bold tabular-nums text-[#b5652b] dark:text-[#e59862]">
                      {wt.accuracyPercent}%
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenTopic(wt.topicId)}
                      className="text-xs font-semibold text-[#134e5e] dark:text-[#5eaec2] hover:underline"
                    >
                      راجع الشرح
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#134e5e] dark:text-[#5eaec2]" />
              <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">أحدث الجلسات</h2>
            </div>
            <button
              type="button"
              onClick={onOpenExams}
              className="text-xs font-semibold text-[#134e5e] dark:text-[#5eaec2] hover:underline"
            >
              بدء اختبار
            </button>
          </div>

          {data.recentSessions.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
              لم تسجل أي جلسات تدريب أو اختبارات بعد.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.recentSessions.map((s) => (
                <li key={s.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-white truncate">{s.label}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{formatDateAr(s.date)}</div>
                  </div>
                  <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                    {s.answeredCount}/{s.totalCount}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
