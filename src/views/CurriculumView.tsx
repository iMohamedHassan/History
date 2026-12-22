import { ArrowLeft, BookOpen, BookOpenCheck, Check, ClipboardCheck, Clock, Layers, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SemesterId } from '../../shared/types';
import { api, ApiError, type EnrichedCurriculum } from '../lib/api';

interface CurriculumViewProps {
  initialSemesterId?: SemesterId;
  onSelectSemester?: (semesterId: SemesterId) => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenQuestionBank: () => void;
  onOpenSolvedQuestions: (semesterId: SemesterId) => void;
  onStartSemesterExam: (semesterId: SemesterId, title: string) => void;
}

export function CurriculumView({
  initialSemesterId = 'sem1',
  onSelectSemester,
  onOpenLesson,
  onOpenQuestionBank,
  onOpenSolvedQuestions,
  onStartSemesterExam,
}: CurriculumViewProps) {
  const [curriculum, setCurriculum] = useState<EnrichedCurriculum | null>(null);
  const [activeSemesterId, setActiveSemesterId] = useState<SemesterId>(initialSemesterId);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setActiveSemesterId(initialSemesterId);
  }, [initialSemesterId]);

  useEffect(() => {
    let active = true;
    api
      .getCurriculum()
      .then((res) => {
        if (active) setCurriculum(res.curriculum);
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'تعذر تحميل المنهج الدراسي.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSwitchSemester = (id: SemesterId) => {
    setActiveSemesterId(id);
    onSelectSemester?.(id);
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-24 bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800" />
        <div className="h-64 bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800" />
      </div>
    );
  }

  if (error || !curriculum) {
    return (
      <div className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center">
        <p className="text-slate-700 dark:text-slate-200">{error || 'تعذر تحميل المنهج.'}</p>
      </div>
    );
  }

  const semesters = curriculum.semesters ?? [];
  const activeSemester = semesters.find((s) => s.id === activeSemesterId) ?? semesters[0];
  const visibleUnits = activeSemester ? activeSemester.units : curriculum.units;

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#b5652b] dark:text-[#e59862]">
            {curriculum.system} · {curriculum.grade} · <span dir="ltr" className="inline-block">{curriculum.academicYear}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white">
            المنهج الدراسي الكامل
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            اختر الفصل الدراسي لتصفح وحداته ودروسه المستقلة، ثم ابدأ بدراسة الموضوعات بالترتيب والتطبيق عليها.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenSolvedQuestions(activeSemesterId)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/35 dark:hover:bg-emerald-950/55 border border-emerald-300 dark:border-emerald-800 text-sm font-semibold text-emerald-900 dark:text-emerald-200"
          >
            <BookOpenCheck className="w-4 h-4" />
            <span>الأسئلة المحلولة</span>
          </button>
          <button
            type="button"
            onClick={onOpenQuestionBank}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200"
          >
            <Search className="w-4 h-4" />
            <span>بنك الأسئلة</span>
          </button>
        </div>
      </header>

      {/* Prominent Two-Semester Switcher */}
      {semesters.length > 0 && (
        <section aria-label="اختيار الفصل الدراسي" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {semesters.map((sem) => {
            const isSelected = sem.id === activeSemester?.id;
            return (
              <button
                key={sem.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => handleSwitchSemester(sem.id)}
                className={`text-right rounded-2xl p-5 border-2 transition-colors space-y-2 ${
                  isSelected
                    ? 'bg-white dark:bg-[#141e22] border-[#134e5e] dark:border-[#5eaec2] shadow-sm'
                    : 'bg-white/70 dark:bg-[#141e22]/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className={`font-semibold ${isSelected ? 'text-[#b5652b] dark:text-[#e59862]' : 'text-slate-500 dark:text-slate-400'}`}>
                    {sem.officialPartLabel}
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-[#134e5e] dark:text-[#5eaec2]">
                    {sem.stats.completionPercent}% مقروء
                  </span>
                </div>
                <div className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                  {sem.title}
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                  <span>{sem.stats.totalUnits} وحدات</span>
                  <span>{sem.stats.totalLessons} درساً</span>
                  <span>{sem.stats.totalTopics} موضوعاً</span>
                  <span className="font-mono tabular-nums">{sem.stats.totalQuestions} سؤالاً</span>
                </div>
              </button>
            );
          })}
        </section>
      )}

      {/* Active Semester Info & Comprehensive Exam CTA */}
      {activeSemester && (
        <section className="bg-[#f0f6f8] dark:bg-[#122026] border border-[#cfe0e5] dark:border-[#233d47] rounded-xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-sm font-display font-bold text-slate-900 dark:text-white">
              {activeSemester.title} — {activeSemester.subtitle}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {activeSemester.id === 'sem1'
                ? 'المصدر الأساسي: الملخص التكميلي (18/18 صفحة معالجة، 168 سؤالاً أصلياً + 120 إضافياً) مع مطابقة فهرس كتاب الطالب الجزء الأول (4/127 صفحة تمت مراجعتها).'
                : 'المصدر الأساسي: كتاب الطالب الرسمي — الجزء الثاني (111/114 صفحة معالجة بالكامل، 3 صفحات غلاف/فراغ مستبعدة). كتاب التقييمات بانتظار الرفع.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartSemesterExam(activeSemester.id, `اختبار شامل: ${activeSemester.title}`)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
          >
            <ClipboardCheck className="w-4 h-4" />
            <span>اختبار {activeSemester.shortTitle}</span>
          </button>
        </section>
      )}

      {/* Units & Lessons of Selected Semester Only */}
      <div className="space-y-10">
        {visibleUnits.map((unit) => (
          <section key={unit.id} className="space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#134e5e] dark:text-[#5eaec2]">
                {activeSemester ? `${activeSemester.shortTitle} · ` : ''}الوحدة {unit.order}
              </div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                {unit.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">{unit.description}</p>
            </div>

            {/* Compact visual unit pathway connecting lessons in sequence */}
            <div className="hidden md:flex items-center gap-2 p-3 rounded-xl bg-white/80 dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 overflow-x-auto">
              {unit.lessons.map((lesson, idx) => {
                const isDone = lesson.completionState === 'mastered';
                const isActive = lesson.completionState === 'in_progress';
                return (
                  <div key={lesson.id} className="flex items-center gap-2 flex-1 min-w-0">
                    <button
                      type="button"
                      onClick={() => onOpenLesson(lesson.id)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium min-w-0 flex-1 transition-colors ${
                        isDone
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/25 dark:border-emerald-800 dark:text-emerald-200'
                          : isActive
                            ? 'bg-[#e6f0f2] border-[#134e5e]/50 text-[#0e3d4a] dark:bg-[#1b323b] dark:border-[#5eaec2]/50 dark:text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-700 hover:border-[#134e5e]/40 dark:bg-[#0f171a] dark:border-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full font-mono text-[11px] font-bold flex items-center justify-center shrink-0 ${
                          isDone
                            ? 'bg-emerald-600 text-white'
                            : isActive
                              ? 'bg-[#134e5e] text-white'
                              : 'bg-white border border-slate-300 text-slate-600 dark:bg-[#141e22] dark:border-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {isDone ? <Check className="w-3 h-3" /> : lesson.order}
                      </span>
                      <span className="truncate">{lesson.title}</span>
                    </button>
                    {idx < unit.lessons.length - 1 && (
                      <ArrowLeft className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {unit.lessons.map((lesson) => {
                const readingPct =
                  lesson.totalTopicsCount > 0
                    ? Math.round((lesson.contentCompletedTopicsCount / lesson.totalTopicsCount) * 100)
                    : 0;
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => onOpenLesson(lesson.id)}
                    className="text-right bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 hover:border-[#134e5e] dark:hover:border-[#5eaec2] rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors group"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#b5652b] dark:text-[#e59862]">
                          الدرس {lesson.order}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          {lesson.completionState === 'mastered'
                            ? 'مُتقَن بالكامل'
                            : lesson.completionState === 'in_progress'
                              ? 'قيد الدراسة'
                              : 'لم يبدأ'}
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-display font-bold text-slate-900 dark:text-white group-hover:text-[#134e5e] dark:group-hover:text-[#5eaec2] transition-colors">
                        {lesson.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-6">
                        {lesson.summary}
                      </p>
                    </div>

                    <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Layers className="w-3.5 h-3.5" />
                          {lesson.totalTopicsCount} موضوعات
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          نحو {lesson.estimatedMinutes} دقيقة
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="w-3.5 h-3.5" />
                          {lesson.contentCompletedTopicsCount}/{lesson.totalTopicsCount} مقروء
                        </span>
                        <span className="font-mono tabular-nums">
                          {lesson.answeredCount}/{lesson.questionCount} سؤال
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-[#134e5e] dark:bg-[#5eaec2] rounded-full transition-all"
                          style={{ width: `${readingPct}%` }}
                        />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
