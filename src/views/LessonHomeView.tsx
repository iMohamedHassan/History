import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Play,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError, type LessonDetailResponse } from '../lib/api';
import { formatDateAr, LEARNING_STATE_LABELS } from '../lib/labels';

interface LessonHomeViewProps {
  lessonId: string;
  onBack: () => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenTopic: (topicId: string) => void;
  onStartTopicPractice: (lessonId: string, topicId: string, label: string) => void;
  onStartLessonPractice: (lessonId: string, label: string) => void;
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

      {/* Learning Objectives */}
      <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
        <h2 className="text-base font-display font-bold text-slate-900 dark:text-white">أهداف الدرس</h2>
        <ul className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {lesson.objectives.map((obj, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200 leading-6">
              <CheckCircle2 className="w-4 h-4 text-[#134e5e] dark:text-[#5eaec2] shrink-0 mt-1" />
              <span>{obj}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Ordered Topics List (Primary Learning Path) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-xl font-display font-bold text-slate-900 dark:text-white">موضوعات الدرس بالترتيب</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ادرس كل موضوع بالترتيب ثم أجب عن أسئلته الخاصة قبل الانتقال للتقييم الشامل.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onStartLessonPractice(lesson.id, lesson.title)}
            className="text-xs font-semibold text-[#134e5e] dark:text-[#5eaec2] hover:underline"
          >
            تدريب شامل على كل أسئلة الدرس ({stats.totalQuestions})
          </button>
        </div>

        <ol className="space-y-3">
          {lesson.topics.map((topic, idx) => (
            <li
              key={topic.id}
              className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:border-[#134e5e]/50 dark:hover:border-[#5eaec2]/50 transition-colors"
            >
              <div className="flex items-start gap-4 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-[#e6f0f2] dark:bg-[#1f343c] text-[#134e5e] dark:text-[#6cb8cb] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                  {idx + 1}
                </div>
                <div className="min-w-0 space-y-1">
                  <button
                    type="button"
                    onClick={() => onOpenTopic(topic.id)}
                    className="text-right font-display font-bold text-base text-slate-900 dark:text-white hover:text-[#134e5e] dark:hover:text-[#5eaec2] transition-colors"
                  >
                    {topic.title}
                  </button>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-6">
                    {topic.learningOutcome}
                  </p>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs pt-0.5">
                    <span className={`font-semibold ${STATE_STYLE[topic.mastery.learningState] ?? ''}`}>
                      {LEARNING_STATE_LABELS[topic.mastery.learningState] ?? topic.mastery.learningState}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      نحو {topic.estimatedMinutes ?? 5} دقائق
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      {topic.questionCount} سؤالاً خاصاً بالموضوع
                    </span>
                    {topic.mastery.attemptsCount > 0 && (
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        دقة {topic.mastery.accuracyPercent}%
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 pr-13 md:pr-0">
                <button
                  type="button"
                  onClick={() => onOpenTopic(topic.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>{topic.mastery.contentCompleted ? 'مراجعة الشرح' : 'دراسة الموضوع'}</span>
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
            </li>
          ))}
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
