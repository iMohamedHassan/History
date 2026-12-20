import { ArrowLeft, CheckCircle2, PlayCircle } from 'lucide-react';
import type { EnrichedCurriculum } from '../lib/api';

interface CurriculumViewProps {
  curriculum: EnrichedCurriculum;
  onOpenLesson: (lessonId: string) => void;
  onStartPractice: (lessonId: string) => void;
}

const STATE_LABEL: Record<string, string> = {
  mastered: 'مُتقَن',
  in_progress: 'قيد الدراسة',
  not_started: 'لم يبدأ',
};

export function CurriculumView({ curriculum, onOpenLesson, onStartPractice }: CurriculumViewProps) {
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {curriculum.country} · {curriculum.system} · {curriculum.grade} · {curriculum.semester} · <span dir="ltr" className="bidi-isolate inline-block">{curriculum.academicYear}</span>
        </p>
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          منهج {curriculum.subject}
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl">
          3 وحدات و12 درساً منظمة بحسب فهرس الملف التكميلي المرفق. اختر أي درس لبدء التدريب المباشر أو استعراض خريطة موضوعاته وجداول المقارنة.
        </p>
      </header>

      <div className="space-y-8">
        {curriculum.units.map((unit) => (
          <section
            key={unit.id}
            className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden"
          >
            <div className="px-5 sm:px-6 py-4 bg-slate-50/80 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800">
              <div className="text-xs font-medium text-[#134e5e] dark:text-[#7ac2d4] mb-0.5">
                الوحدة {unit.order}
              </div>
              <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                {unit.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">{unit.description}</p>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {unit.lessons.map((lesson) => {
                const pct =
                  lesson.questionCount > 0
                    ? Math.round((lesson.answeredCount / lesson.questionCount) * 100)
                    : 0;
                return (
                  <div
                    key={lesson.id}
                    className="p-5 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                  >
                    <div className="space-y-1.5 min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {lesson.completionState === 'mastered' && (
                          <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenLesson(lesson.id)}
                          className="font-display font-bold text-base sm:text-lg text-right text-slate-900 dark:text-white hover:text-[#134e5e] dark:hover:text-[#7ac2d4] transition-colors"
                        >
                          الدرس {lesson.order}: {lesson.title}
                        </button>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 line-clamp-2">
                        {lesson.summary}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>{STATE_LABEL[lesson.completionState]}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          <span className="font-mono">{lesson.answeredCount}</span> من{' '}
                          <span className="font-mono">{lesson.questionCount}</span> سؤال
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{lesson.originalQuestionCount} أصلي</span>
                        {lesson.answeredCount > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">دقة {lesson.accuracyPercent}%</span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-800 dark:text-amber-300">بانتظار مطابقة كتاب الوزارة</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="hidden sm:block w-24">
                        <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-[#134e5e] dark:bg-[#5eaec2]"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenLesson(lesson.id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <span>تفاصيل</span>
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartPractice(lesson.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
                      >
                        <PlayCircle className="w-4 h-4" />
                        <span>ابدأ التدريب</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
