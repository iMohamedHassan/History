import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  GitBranch,
  Lightbulb,
  MapPin,
  Play,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { api, ApiError, type TopicDetailResponse } from '../lib/api';
import { LEARNING_STATE_LABELS } from '../lib/labels';

interface TopicStudyViewProps {
  topicId: string;
  onOpenCurriculum: () => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenTopic: (topicId: string) => void;
  onStartTopicPractice: (lessonId: string, topicId: string, label: string) => void;
}

const STATE_TONE: Record<string, string> = {
  not_started: 'text-slate-500 dark:text-slate-400',
  studying: 'text-[#134e5e] dark:text-[#5eaec2]',
  content_completed: 'text-emerald-700 dark:text-emerald-400',
  practice_completed: 'text-[#134e5e] dark:text-[#5eaec2]',
  needs_revision: 'text-[#b5652b] dark:text-[#e59862]',
  mastered: 'text-emerald-700 dark:text-emerald-400',
};

export function TopicStudyView({
  topicId,
  onOpenCurriculum,
  onOpenLesson,
  onOpenTopic,
  onStartTopicPractice,
}: TopicStudyViewProps) {
  const [data, setData] = useState<TopicDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    Promise.all([api.getTopic(topicId), api.startTopic(topicId).catch(() => null)])
      .then(([detail, started]) => {
        if (!active) return;
        setData(started ? { ...detail, mastery: started.mastery } : detail);
        window.scrollTo({ top: 0, behavior: 'auto' });
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'تعذر تحميل شرح الموضوع.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [topicId]);

  const handleCompleteAndPractice = async () => {
    if (!data) return;
    setMarking(true);
    try {
      const res = await api.completeTopicContent(data.topic.id);
      setData((prev) => (prev ? { ...prev, mastery: res.mastery } : prev));
      onStartTopicPractice(data.lesson.id, data.topic.id, data.topic.title);
    } catch {
      onStartTopicPractice(data.lesson.id, data.topic.id, data.topic.title);
    } finally {
      setMarking(false);
    }
  };

  const handleMarkReadOnly = async () => {
    if (!data) return;
    setMarking(true);
    try {
      const res = await api.completeTopicContent(data.topic.id);
      setData((prev) => (prev ? { ...prev, mastery: res.mastery } : prev));
    } finally {
      setMarking(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto space-y-6 animate-pulse">
        <div className="h-5 w-64 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-10 w-3/4 bg-slate-200 dark:bg-slate-800 rounded" />
        <div className="h-44 bg-white dark:bg-[#141e22] rounded-xl border border-slate-200 dark:border-slate-800" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-2xl mx-auto bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-4">
        <p className="text-slate-700 dark:text-slate-200">{error || 'تعذر العثور على الموضوع.'}</p>
        <button
          type="button"
          onClick={onOpenCurriculum}
          className="px-4 py-2 rounded-lg bg-[#134e5e] text-white text-sm font-semibold"
        >
          العودة إلى المنهج
        </button>
      </div>
    );
  }

  const { semester, unit, lesson, topic, topicIndex, totalTopicsInLesson, prevTopic, nextTopic, mastery } = data;
  const isContentDone = mastery.contentCompleted;

  return (
    <article className="max-w-4xl mx-auto space-y-8">
      {/* Breadcrumb & Back */}
      <nav aria-label="مسار الموضوع" className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <button type="button" onClick={onOpenCurriculum} className="hover:text-[#134e5e] dark:hover:text-[#5eaec2]">
          المنهج
        </button>
        <span>‹</span>
        <span>{semester?.title ?? ''}</span>
        <span>‹</span>
        <span>الوحدة {unit.order}: {unit.title}</span>
        <span>‹</span>
        <button
          type="button"
          onClick={() => onOpenLesson(lesson.id)}
          className="hover:text-[#134e5e] dark:hover:text-[#5eaec2] font-medium"
        >
          {lesson.title}
        </button>
        <span>‹</span>
        <span className="text-slate-800 dark:text-slate-200">{topic.title}</span>
      </nav>

      {/* Topic Header */}
      <header className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-300">
            <span className="font-semibold text-[#134e5e] dark:text-[#5eaec2]">
              الموضوع {topicIndex} من {totalTopicsInLesson}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              نحو {topic.estimatedMinutes ?? 5} دقائق قراءة
            </span>
            <span className={`font-semibold ${STATE_TONE[mastery.learningState] ?? ''}`}>
              {LEARNING_STATE_LABELS[mastery.learningState] ?? mastery.learningState}
            </span>
          </div>
          <span className="text-slate-500 dark:text-slate-400">{topic.sourcePageRef}</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-display font-bold text-slate-900 dark:text-white leading-snug">
          {topic.title}
        </h1>

        <div className="border-r-2 border-[#b5652b] pr-3.5 py-0.5 text-sm text-slate-600 dark:text-slate-300">
          <strong className="text-slate-800 dark:text-slate-100">هدف الموضوع: </strong>
          {topic.learningOutcome}
        </div>

        {topic.intro && (
          <p className="text-base leading-8 text-slate-700 dark:text-slate-200 pt-1">{topic.intro}</p>
        )}
      </header>

      {/* Main Structured Textbook Sections */}
      {topic.sections && topic.sections.length > 0 && (
        <div className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-8">
          {topic.sections.map((sec, idx) => (
            <section key={idx} className="space-y-3">
              <h2 className="text-lg sm:text-xl font-display font-bold text-[#134e5e] dark:text-[#6cb8cb] border-b border-slate-100 dark:border-slate-800 pb-2">
                {sec.heading}
              </h2>
              {sec.paragraphs.map((p, pIdx) => (
                <p key={pIdx} className="text-base leading-8 text-slate-800 dark:text-slate-200">
                  {p}
                </p>
              ))}
              {sec.bullets && sec.bullets.length > 0 && (
                <ul className="space-y-2.5 pr-5 list-disc marker:text-[#b5652b] text-slate-800 dark:text-slate-200">
                  {sec.bullets.map((b, bIdx) => (
                    <li key={bIdx} className="text-[15.5px] leading-8">
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Key Definitions */}
      {topic.definitions && topic.definitions.length > 0 && (
        <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
            <BookOpen className="w-5 h-5" />
            <h2 className="text-lg font-display font-bold">مفاهيم وتعريفات أساسية</h2>
          </div>
          <dl className="divide-y divide-slate-100 dark:divide-slate-800">
            {topic.definitions.map((def, i) => (
              <div key={i} className="py-3 first:pt-0 last:pb-0">
                <dt className="font-bold text-slate-900 dark:text-white text-sm sm:text-base">{def.term}</dt>
                <dd className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 mt-1 leading-7">
                  {def.definition}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* Key Facts Highlight */}
      {topic.keyFacts && topic.keyFacts.length > 0 && (
        <section className="bg-[#f0f6f8] dark:bg-[#122026] border border-[#cfe0e5] dark:border-[#233d47] rounded-2xl p-6 sm:p-7 space-y-3">
          <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
            <Compass className="w-5 h-5" />
            <h2 className="text-lg font-display font-bold">أبرز الحقائق التاريخية</h2>
          </div>
          <ul className="space-y-2 pr-5 list-disc marker:text-[#134e5e] dark:marker:text-[#6cb8cb]">
            {topic.keyFacts.map((fact, idx) => (
              <li key={idx} className="text-sm sm:text-[15px] leading-7 text-slate-800 dark:text-slate-200">
                {fact}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Timeline Dates */}
      {topic.keyDates && topic.keyDates.length > 0 && (
        <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
            <Calendar className="w-5 h-5" />
            <h2 className="text-lg font-display font-bold">التسلسل الزمني والأحداث</h2>
          </div>
          <ol className="relative border-r-2 border-slate-200 dark:border-slate-700 mr-2 space-y-4">
            {topic.keyDates.map((item, i) => (
              <li key={i} className="pr-5 relative">
                <span className="w-2.5 h-2.5 rounded-full bg-[#b5652b] absolute -right-[6px] top-2" />
                <div className="font-mono font-bold text-sm text-[#964f1d] dark:text-[#e59862] tabular-nums">
                  {item.date}
                </div>
                <div className="text-sm sm:text-[15px] text-slate-800 dark:text-slate-200 mt-0.5 leading-7">
                  {item.event}
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Cause & Effect */}
      {topic.causeEffect && topic.causeEffect.length > 0 && (
        <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
            <GitBranch className="w-5 h-5" />
            <h2 className="text-lg font-display font-bold">العلاقات السببية (السبب والنتيجة)</h2>
          </div>
          <div className="space-y-3">
            {topic.causeEffect.map((pair, i) => (
              <div
                key={i}
                className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0d1417] border border-slate-200 dark:border-slate-800"
              >
                <div>
                  <div className="text-xs font-semibold text-[#964f1d] dark:text-[#e59862] mb-1">السبب</div>
                  <p className="text-sm leading-7 text-slate-800 dark:text-slate-200">{pair.cause}</p>
                </div>
                <div className="md:border-r md:border-slate-200 dark:md:border-slate-800 md:pr-4">
                  <div className="text-xs font-semibold text-[#134e5e] dark:text-[#6cb8cb] mb-1">النتيجة</div>
                  <p className="text-sm leading-7 text-slate-800 dark:text-slate-200">{pair.effect}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Figures & Places */}
      {((topic.keyFigures && topic.keyFigures.length > 0) || (topic.keyPlaces && topic.keyPlaces.length > 0)) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {topic.keyFigures && topic.keyFigures.length > 0 && (
            <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
                <Users className="w-5 h-5" />
                <h2 className="text-base font-display font-bold">شخصيات محورية</h2>
              </div>
              <ul className="space-y-3">
                {topic.keyFigures.map((fig, i) => (
                  <li key={i} className="text-sm border-b border-slate-100 dark:border-slate-800 last:border-0 pb-2.5 last:pb-0">
                    <div className="font-bold text-slate-900 dark:text-white">{fig.name}</div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5 leading-6">{fig.role}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {topic.keyPlaces && topic.keyPlaces.length > 0 && (
            <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
                <MapPin className="w-5 h-5" />
                <h2 className="text-base font-display font-bold">أماكن ومواقع تاريخية</h2>
              </div>
              <ul className="space-y-3">
                {topic.keyPlaces.map((pl, i) => (
                  <li key={i} className="text-sm border-b border-slate-100 dark:border-slate-800 last:border-0 pb-2.5 last:pb-0">
                    <div className="font-bold text-slate-900 dark:text-white">{pl.name}</div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5 leading-6">{pl.significance}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      {/* Comparison Tables */}
      {topic.comparisonTables &&
        topic.comparisonTables.map((tbl, tIdx) => (
          <section
            key={tIdx}
            className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">{tbl.title}</h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">{tbl.sourcePageRef}</span>
            </div>
            <div className="overflow-x-auto -mx-2 px-2">
              <table className="w-full min-w-[520px] text-sm border-collapse">
                <thead>
                  <tr className="bg-[#134e5e] text-white">
                    {tbl.headers.map((h, i) => (
                      <th key={i} className="text-right font-semibold py-2.5 px-3.5 border border-[#0e3d4a]">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {tbl.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="odd:bg-white even:bg-slate-50 dark:odd:bg-[#141e22] dark:even:bg-[#10181c]">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className="py-2.5 px-3.5 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 leading-6 align-top"
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}

      {/* Points to Remember */}
      {topic.rememberPoints && topic.rememberPoints.length > 0 && (
        <section className="bg-[#fdf6ef] dark:bg-[#221912] border border-[#f0d8c0] dark:border-[#4b3523] rounded-2xl p-6 space-y-3">
          <div className="flex items-center gap-2 text-[#964f1d] dark:text-[#e59862]">
            <Lightbulb className="w-5 h-5" />
            <h2 className="text-base font-display font-bold">نقاط أساسية للحفظ والتمييز</h2>
          </div>
          <ul className="space-y-2 pr-5 list-disc marker:text-[#b5652b]">
            {topic.rememberPoints.map((pt, i) => (
              <li key={i} className="text-sm sm:text-[15px] leading-7 text-slate-800 dark:text-slate-200">
                {pt}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Primary End-of-Topic Action Box (Separates reading from mastery!) */}
      <section className="bg-white dark:bg-[#141e22] border-2 border-[#134e5e]/20 dark:border-[#5eaec2]/30 rounded-2xl p-6 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
              {isContentDone ? 'تمت دراسة محتوى هذا الموضوع' : 'هل انتهيت من فهم هذا الموضوع؟'}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              يحتوي هذا الموضوع على{' '}
              <strong className="font-mono tabular-nums">{data.questionCount}</strong>{' '}
              سؤالاً تدريبياً مخصصاً له (تُعرض بترتيب تعليمي متدرج). إتمام القراءة لا يُعد إتقاناً إلا بعد التطبيق الصحيح.
            </p>
          </div>
          {isContentDone && (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-400 shrink-0">
              <CheckCircle2 className="w-4.5 h-4.5" />
              تمت القراءة
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            disabled={marking}
            onClick={handleCompleteAndPractice}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm font-semibold transition-colors disabled:opacity-60"
          >
            <Play className="w-4 h-4" />
            <span>أتممت دراسة الموضوع — ابدأ تدريب هذا الموضوع</span>
          </button>

          {!isContentDone && (
            <button
              type="button"
              disabled={marking}
              onClick={handleMarkReadOnly}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>تحديد كمقروء فقط</span>
            </button>
          )}
        </div>
      </section>

      {/* Previous / Next Topic Navigation */}
      <nav aria-label="التنقل بين الموضوعات" className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800">
        {prevTopic ? (
          <button
            type="button"
            onClick={() => onOpenTopic(prevTopic.id)}
            className="text-right p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 hover:border-[#134e5e] dark:hover:border-[#5eaec2] transition-colors flex items-center gap-3"
          >
            <ArrowRight className="w-4 h-4 text-[#134e5e] dark:text-[#5eaec2] shrink-0" />
            <div className="min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">الموضوع السابق</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{prevTopic.title}</div>
            </div>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpenLesson(lesson.id)}
            className="text-right p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 hover:border-[#134e5e] transition-colors flex items-center gap-3"
          >
            <ArrowRight className="w-4 h-4 text-[#134e5e] shrink-0" />
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">العودة</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">صفحة الدرس</div>
            </div>
          </button>
        )}

        {nextTopic ? (
          <button
            type="button"
            onClick={() => onOpenTopic(nextTopic.id)}
            className="text-left p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 hover:border-[#134e5e] dark:hover:border-[#5eaec2] transition-colors flex items-center justify-end gap-3"
          >
            <div className="min-w-0">
              <div className="text-xs text-slate-500 dark:text-slate-400">الموضوع التالي</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{nextTopic.title}</div>
            </div>
            <ArrowLeft className="w-4 h-4 text-[#134e5e] dark:text-[#5eaec2] shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onOpenLesson(lesson.id)}
            className="text-left p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 hover:border-[#134e5e] transition-colors flex items-center justify-end gap-3"
          >
            <div>
              <div className="text-xs text-slate-500 dark:text-slate-400">نهاية الدرس</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">مراجعة الدرس وبدء التقييم</div>
            </div>
            <ArrowLeft className="w-4 h-4 text-[#134e5e] shrink-0" />
          </button>
        )}
      </nav>
    </article>
  );
}
