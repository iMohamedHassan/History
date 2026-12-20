import { BookOpen, Clock, Layers, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError, type EnrichedCurriculum } from '../lib/api';

interface CurriculumViewProps {
  onOpenLesson: (lessonId: string) => void;
  onOpenQuestionBank: () => void;
}

export function CurriculumView({ onOpenLesson, onOpenQuestionBank }: CurriculumViewProps) {
  const [curriculum, setCurriculum] = useState<EnrichedCurriculum | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-56 bg-slate-200 dark:bg-slate-800 rounded" />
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

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#b5652b] dark:text-[#e59862]">
            {curriculum.system} · {curriculum.grade} · {curriculum.semester}
          </div>
          <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white">
            المنهج الدراسي
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            3 وحدات دراسية · 12 درساً منظماً · ابدأ بدراسة موضوعات كل درس بالترتيب ثم انتقل إلى التدريب والتقييم.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenQuestionBank}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22] hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 shrink-0"
        >
          <Search className="w-4 h-4" />
          <span>تصفح بنك الأسئلة</span>
        </button>
      </header>

      <div className="space-y-10">
        {curriculum.units.map((unit) => (
          <section key={unit.id} className="space-y-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold text-[#134e5e] dark:text-[#5eaec2]">الوحدة {unit.order}</div>
              <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                {unit.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">{unit.description}</p>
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
