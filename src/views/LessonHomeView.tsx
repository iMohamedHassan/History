import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  BookOpenCheck,
  Check,
  ClipboardCheck,
  Clock,
  Flag,
  GitBranch,
  Play,
  Target,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SemesterId } from '../../shared/types';
import { ScrollReveal } from '../components/ScrollReveal';
import { api, ApiError, type LessonDetailResponse } from '../lib/api';
import { formatDateAr, LEARNING_STATE_LABELS } from '../lib/labels';

interface LessonHomeViewProps {
  lessonId: string;
  onBack: () => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenTopic: (topicId: string) => void;
  onStartTopicPractice: (lessonId: string, topicId: string, label: string) => void;
  onStartLessonPractice: (lessonId: string, label: string) => void;
  onOpenSolvedLesson: (semesterId: SemesterId, unitId: string, lessonId: string) => void;
  onStartLessonExam: (lessonId: string, title: string) => void;
}

const STATE_STYLE: Record<string, string> = {
  not_started: 'text-slate-500 dark:text-slate-400',
  studying: 'text-[#134e5e] dark:text-[#5eaec2]',
  content_completed: 'text-emerald-700 dark:text-emerald-400',
  practice_completed: 'text-[#134e5e] dark:text-[#5eaec2]',
  needs_revision: 'text-[#b5652b] dark:text-[#e59862]',
  mastered: 'text-emerald-700 dark:text-emerald-400',
};

export function LessonHomeView({
  lessonId,
  onBack,
  onOpenLesson,
  onOpenTopic,
  onStartTopicPractice,
  onStartLessonPractice,
  onOpenSolvedLesson,
  onStartLessonExam,
}: LessonHomeViewProps) {
  const [data, setData] = useState<LessonDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getLesson(lessonId)
      .then((res) => {
        if (active) {
          setData(res);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof ApiError ? err.message : 'تعذر تحميل الدرس.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [lessonId]);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-44 bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
        <p className="text-slate-700 dark:text-slate-200">{error || 'الدرس غير متاح.'}</p>
        <button type="button" onClick={onBack} className="px-4 py-2 rounded-lg bg-[#134e5e] text-white text-sm">
          العودة للمنهج
        </button>
      </div>
    );
  }

  const { semester, unit, lesson, stats, prevLesson, nextLesson, lessonExams } = data;
  const nextStudyTopic =
    lesson.topics.find((t) => !t.mastery.contentCompleted) ?? lesson.topics[0];
  const readingPercent =
    stats.totalTopics > 0 ? Math.round((stats.contentCompletedTopics / stats.totalTopics) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <button type="button" onClick={onBack} className="hover:text-[#134e5e] dark:hover:text-[#5eaec2]">
          المنهج
        </button>
        <span>‹</span>
        <span>{semester?.title ?? ''}</span>
        <span>‹</span>
        <span>الوحدة {unit.order}: {unit.title}</span>
        <span>‹</span>
        <span className="text-slate-800 dark:text-slate-200">الدرس {lesson.order}</span>
      </div>

      {/* Lesson Hero */}
      <header className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="text-xs font-semibold text-[#b5652b] dark:text-[#e59862]">
              {semester?.title ? `${semester.title} · ` : ''}الوحدة {unit.order} · الدرس {lesson.order}
            </div>
            <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white leading-snug">
              {lesson.title}
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              {lesson.summary}
            </p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
              <span className="inline-flex items-center gap-1">
                <BookOpen className="w-3.5 h-3.5" />
                {stats.totalTopics} موضوعات دراسية
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                نحو {lesson.estimatedMinutes ?? 15} دقيقة
              </span>
              <span>{stats.totalQuestions} سؤالاً تدريبياً</span>
              <span>{lesson.sourcePages}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0">
            {nextStudyTopic && (
              <button
                type="button"
                onClick={() => onOpenTopic(nextStudyTopic.id)}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm font-semibold transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  {stats.contentCompletedTopics === 0 ? 'ابدأ دراسة الدرس' : 'متابعة دراسة الدرس'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenSolvedLesson(semester?.id ?? unit.semesterId, unit.id, lesson.id)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/35 dark:hover:bg-emerald-950/55 border border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <BookOpenCheck className="w-4 h-4" />
              <span>الأسئلة المحلولة للدرس ({stats.totalQuestions})</span>
            </button>
            <button
              type="button"
              onClick={() => onStartLessonExam(lesson.id, `تقييم درس: ${lesson.title}`)}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-[#134e5e] dark:border-[#5eaec2] text-[#134e5e] dark:text-[#5eaec2] hover:bg-[#e6f0f2] dark:hover:bg-[#1f343c] text-sm font-semibold transition-colors whitespace-nowrap"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>تقييم الدرس الشامل</span>
            </button>
          </div>
        </div>

        {/* Reading vs Mastery Progress Strip */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">دراسة المحتوى</span>
              <span className="font-mono font-bold tabular-nums text-slate-800 dark:text-slate-100">
                {stats.contentCompletedTopics} / {stats.totalTopics}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#134e5e] dark:bg-[#5eaec2] rounded-full transition-all"
                style={{ width: `${readingPercent}%` }}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">الموضوعات المُتقَنة بالتطبيق</span>
              <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                {stats.masteredTopics} / {stats.totalTopics}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-emerald-600 dark:bg-emerald-500 rounded-full transition-all"
                style={{
                  width: `${stats.totalTopics > 0 ? Math.round((stats.masteredTopics / stats.totalTopics) * 100) : 0}%`,
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-6 text-sm">
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">الأسئلة المُجابة</div>
              <div className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                {stats.answeredUnique} / {stats.totalQuestions}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">الدقة</div>
              <div className="font-mono font-bold tabular-nums text-[#134e5e] dark:text-[#5eaec2]">
                {stats.accuracyPercent}%
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Learning Objectives as Visual Cards */}
      <ScrollReveal variant="fade-up">
        <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
            <Target className="w-5 h-5" />
            <h2 className="text-base sm:text-lg font-display font-bold text-slate-900 dark:text-white">
              ماذا ستتعلم في هذا الدرس؟
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {lesson.objectives.map((obj, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3.5 rounded-xl bg-[#f4f8f9] dark:bg-[#0f191d] border border-[#cde0e5] dark:border-[#243f4a]"
              >
                <span className="w-7 h-7 rounded-lg bg-[#134e5e] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                  {idx + 1}
                </span>
                <div className="space-y-0.5 min-w-0">
                  <div className="text-[11px] font-bold text-[#964f1d] dark:text-[#e59862]">
                    الهدف {idx + 1}
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-100 leading-6">{obj}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      </ScrollReveal>

      {/* Visual Lesson Roadmap Flowchart (replaces flat list) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-[#134e5e] dark:text-[#6cb8cb]" />
            <div>
              <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">
                خريطة مسار الدرس
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                اتبع الخطوات بالترتيب: افهم المخطط، ثم تدرّب، ثم انتقل للمحطة التالية حتى التقييم النهائي.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onStartLessonPractice(lesson.id, lesson.title)}
            className="text-xs font-semibold text-[#134e5e] dark:text-[#5eaec2] hover:underline"
          >
            تدريب شامل على كل أسئلة الدرس ({stats.totalQuestions})
          </button>
        </div>

        {/* Mini horizontal step overview */}
        {lesson.topics.length > 0 && (
          <div className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 overflow-x-auto">
            <div className="flex items-start min-w-[320px]">
              {lesson.topics.map((topic, idx) => {
                const isMastered = topic.mastery.learningState === 'mastered';
                const isDone = topic.mastery.contentCompleted;
                const isNext = nextStudyTopic?.id === topic.id;
                return (
                  <div key={topic.id} className="contents">
                    <button
                      type="button"
                      onClick={() => onOpenTopic(topic.id)}
                      title={topic.title}
                      className="flex flex-col items-center gap-1.5 group shrink-0 w-10 sm:w-24"
                    >
                      <span
                        className={`w-9 h-9 rounded-full border-2 font-mono text-xs font-bold flex items-center justify-center transition-colors ${
                          isMastered || isDone
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : isNext
                              ? 'bg-[#134e5e] border-[#134e5e] text-white ring-4 ring-[#134e5e]/15 dark:ring-[#5eaec2]/20'
                              : 'bg-slate-50 border-slate-300 text-slate-600 dark:bg-[#0d1417] dark:border-slate-600 dark:text-slate-300 group-hover:border-[#134e5e]'
                        }`}
                      >
                        {isMastered || isDone ? <Check className="w-4 h-4" /> : idx + 1}
                      </span>
                      <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 max-w-[92px] truncate hidden sm:block">
                        {topic.title}
                      </span>
                    </button>
                    <div
                      className={`h-0.5 flex-1 mt-[17px] mx-1 rounded-full ${
                        isDone || isMastered
                          ? 'bg-emerald-500'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                );
              })}
              <button
                type="button"
                onClick={() => onStartLessonExam(lesson.id, `تقييم درس: ${lesson.title}`)}
                className="flex flex-col items-center gap-1.5 shrink-0 w-10 sm:w-24 group"
                title="التقييم الشامل"
              >
                <span className="w-9 h-9 rounded-full border-2 border-[#b5652b] bg-[#fdf3ea] dark:bg-[#2b1f15] text-[#964f1d] dark:text-[#e59862] flex items-center justify-center group-hover:bg-[#b5652b] group-hover:text-white transition-colors">
                  <Flag className="w-4 h-4" />
                </span>
                <span className="text-[11px] font-medium text-[#964f1d] dark:text-[#e59862] hidden sm:block">
                  التقييم
                </span>
              </button>
            </div>
          </div>
        )}

        {/* Connected Vertical Flowchart Nodes */}
        <ol className="space-y-0">
          {lesson.topics.map((topic, idx) => {
            const isMastered = topic.mastery.learningState === 'mastered';
            const isDone = topic.mastery.contentCompleted;
            const isNext = nextStudyTopic?.id === topic.id && !isDone;
            return (
              <li key={topic.id} className="flex items-stretch gap-3 sm:gap-4">
                {/* Flowchart Track Column */}
                <div className="flex flex-col items-center shrink-0 pt-4">
                  <div
                    className={`w-10 h-10 rounded-xl border-2 font-mono font-bold text-sm flex items-center justify-center shrink-0 ${
                      isMastered || isDone
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : isNext
                          ? 'bg-[#134e5e] border-[#134e5e] text-white'
                          : 'bg-[#e6f0f2] border-[#b7d1d8] text-[#134e5e] dark:bg-[#1f343c] dark:border-[#365661] dark:text-[#7ac2d4]'
                    }`}
                  >
                    {isMastered || isDone ? <Check className="w-5 h-5" /> : idx + 1}
                  </div>
                  <div className="flex flex-col items-center flex-1 my-1" aria-hidden="true">
                    <div
                      className={`w-0.5 flex-1 min-h-[16px] ${
                        isDone || isMastered
                          ? 'bg-emerald-500/70'
                          : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                    <ArrowDown
                      className={`w-3.5 h-3.5 -mt-1 ${
                        isDone || isMastered
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-600'
                      }`}
                    />
                  </div>
                </div>

                {/* Flowchart Topic Card */}
                <div className="flex-1 min-w-0 pb-4">
                  <div
                    className={`bg-white dark:bg-[#141e22] border rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors ${
                      isNext
                        ? 'border-[#134e5e] dark:border-[#5eaec2] shadow-sm'
                        : isDone || isMastered
                          ? 'border-emerald-200 dark:border-emerald-800/60'
                          : 'border-slate-200 dark:border-slate-800 hover:border-[#134e5e]/50 dark:hover:border-[#5eaec2]/50'
                    }`}
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                        <span className="font-semibold text-[#b5652b] dark:text-[#e59862]">
                          المحطة {idx + 1}
                        </span>
                        <span className={`font-semibold ${STATE_STYLE[topic.mastery.learningState] ?? ''}`}>
                          {LEARNING_STATE_LABELS[topic.mastery.learningState] ?? topic.mastery.learningState}
                        </span>
                        {isNext && (
                          <span className="font-semibold text-[#134e5e] dark:text-[#7ac2d4]">
                            · خطوتك الحالية
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenTopic(topic.id)}
                        className="text-right font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white hover:text-[#134e5e] dark:hover:text-[#5eaec2] transition-colors block"
                      >
                        {topic.title}
                      </button>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-6">
                        {topic.learningOutcome}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-0.5 text-slate-500 dark:text-slate-400">
                        <span>نحو {topic.estimatedMinutes ?? 5} دقائق</span>
                        <span>{topic.questionCount} سؤالاً تدريبياً</span>
                        {topic.mastery.attemptsCount > 0 && (
                          <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300 font-semibold">
                            دقة {topic.mastery.accuracyPercent}%
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenTopic(topic.id)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>{topic.mastery.contentCompleted ? 'مراجعة المخطط' : 'افتح المخطط'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartTopicPractice(lesson.id, topic.id, topic.title)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>تدريب ({topic.questionCount})</span>
                      </button>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}

          {/* Final Flowchart Destination Node: Comprehensive Lesson Exam */}
          <li className="flex items-stretch gap-3 sm:gap-4">
            <div className="flex flex-col items-center shrink-0 pt-2">
              <div className="w-10 h-10 rounded-xl border-2 border-[#b5652b] bg-[#fdf3ea] dark:bg-[#2b1f15] text-[#964f1d] dark:text-[#e59862] flex items-center justify-center shrink-0">
                <Flag className="w-5 h-5" />
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <div className="rounded-2xl border border-[#edd2b6] dark:border-[#4b3523] bg-[#fdf7f1] dark:bg-[#1f1812] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold text-[#964f1d] dark:text-[#e59862]">
                    المحطة النهائية
                  </div>
                  <div className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white mt-0.5">
                    التقييم الشامل للدرس
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
                    بعد فهم جميع المخططات والتدريب عليها، اختبر إتقانك الكامل للدرس دون عرض الإجابات أثناء الحل.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartLessonExam(lesson.id, `تقييم درس: ${lesson.title}`)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#b5652b] hover:bg-[#964f1d] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
                >
                  <ClipboardCheck className="w-4 h-4" />
                  <span>ابدأ التقييم</span>
                </button>
              </div>
            </div>
          </li>
        </ol>
      </section>

      {/* Previous Lesson Assessments History */}
      {lessonExams.length > 0 && (
        <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">سجل تقييمات هذا الدرس</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {lessonExams.slice(0, 4).map((ex) => (
              <div key={ex.id} className="py-2.5 flex items-center justify-between text-sm">
                <span className="text-slate-600 dark:text-slate-300">{formatDateAr(ex.submittedAt)}</span>
                <span className="font-mono font-bold tabular-nums text-[#134e5e] dark:text-[#5eaec2]">
                  {ex.objectiveScorePercent}% ({ex.questionCount} سؤالاً)
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Prev / Next Lesson */}
      <nav aria-label="التنقل بين الدروس" className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
        {prevLesson ? (
          <button
            type="button"
            onClick={() => onOpenLesson(prevLesson.id)}
            className="text-right p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 hover:border-[#134e5e] transition-colors flex items-center gap-3"
          >
            <ArrowRight className="w-4 h-4 text-[#134e5e] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">الدرس السابق</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{prevLesson.title}</div>
            </div>
          </button>
        ) : (
          <div />
        )}
        {nextLesson && (
          <button
            type="button"
            onClick={() => onOpenLesson(nextLesson.id)}
            className="text-left p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 hover:border-[#134e5e] transition-colors flex items-center justify-end gap-3"
          >
            <div className="min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">الدرس التالي</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{nextLesson.title}</div>
            </div>
            <ArrowLeft className="w-4 h-4 text-[#134e5e] shrink-0" />
          </button>
        )}
      </nav>
    </div>
  );
}
