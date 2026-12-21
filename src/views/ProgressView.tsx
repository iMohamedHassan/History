import { useEffect, useState } from 'react';
import type { QuestionType, SemesterId } from '../../shared/types';
import { api, type ProgressResponse } from '../lib/api';
import { formatDateAr, QUESTION_TYPE_LABELS } from '../lib/labels';

const EVENT_LABELS: Record<string, string> = {
  topic_started: 'بدء دراسة موضوع',
  topic_content_completed: 'إتمام قراءة موضوع',
  question_answered: 'إجابة سؤال',
  topic_practice_completed: 'إتمام تدريب موضوع',
  lesson_practice_completed: 'إتمام تدريب درس',
  lesson_mastered: 'إتقان درس',
  unit_exam_completed: 'إتمام اختبار وحدة',
  semester_exam_completed: 'إتمام اختبار فصل دراسي',
  full_year_exam_completed: 'إتمام اختبار العام الدراسي الشامل',
  revision_session_completed: 'إتمام جلسة مراجعة',
};

interface ProgressViewProps {
  onOpenTopic?: (topicId: string) => void;
}

export function ProgressView({ onOpenTopic }: ProgressViewProps) {
  const [scope, setScope] = useState<'all' | SemesterId>('all');
  const [data, setData] = useState<ProgressResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    api
      .getProgress(scope === 'all' ? undefined : scope)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'تعذر تحميل التحليلات.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [scope]);

  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          التقدم والتحليلات
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          جميع المؤشرات محسوبة مباشرة من دراسة الموضوعات ومحاولاتك المسجلة دون أي أرقام مصطنعة.
        </p>
      </header>

      {/* Full Year / Semester Switcher Tabs */}
      <nav aria-label="نطاق التحليلات" className="flex flex-wrap items-center gap-5 border-b border-slate-200 dark:border-slate-800 text-sm">
        {[
          { key: 'all' as const, label: 'العام الدراسي كله' },
          { key: 'sem1' as const, label: 'الفصل الدراسي الأول' },
          { key: 'sem2' as const, label: 'الفصل الدراسي الثاني' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setScope(tab.key)}
            className={`pb-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
              scope === tab.key
                ? 'border-[#134e5e] text-[#134e5e] dark:border-[#5eaec2] dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">جارٍ حساب مؤشرات الأداء الفعلية...</div>
      ) : error || !data ? (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-200">
          {error ?? 'تعذر تحميل البيانات.'}
        </div>
      ) : (
        <>
          {/* Reading vs Mastery Summary Row */}
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">موضوعات تمت قراءتها</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4] mt-1">
                {data.contentCompletedTopics}
                <span className="text-sm font-normal text-slate-400">/{data.totalTopics}</span>
              </div>
            </div>
            <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">موضوعات مُتقَنة بالتطبيق</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {data.masteredTopics}
                <span className="text-sm font-normal text-slate-400">/{data.totalTopics}</span>
              </div>
            </div>
            <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">الدقة الكلية</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {data.objectiveAttempts > 0 ? `${data.overallAccuracyPercent}%` : '—'}
              </div>
            </div>
            <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="text-xs text-slate-500 dark:text-slate-400">إجمالي المحاولات</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {data.totalAttempts}
              </div>
            </div>
          </section>

          {/* Side-by-side Semester Summary when viewing Full Year */}
          {scope === 'all' && data.bySemester && data.bySemester.length > 0 && (
            <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.bySemester.map((sem) => (
                <button
                  key={sem.id}
                  type="button"
                  onClick={() => setScope(sem.id)}
                  className="text-right bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-[#134e5e] dark:hover:border-[#5eaec2] p-5 space-y-2.5 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#b5652b] dark:text-[#e59862]">{sem.officialPartLabel}</span>
                    <span className="font-mono tabular-nums font-bold text-[#134e5e] dark:text-[#7ac2d4]">
                      {sem.completionPercent}%
                    </span>
                  </div>
                  <div className="font-display font-bold text-lg text-slate-900 dark:text-white">{sem.title}</div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <span>مقروء: {sem.contentCompletedTopics}/{sem.totalTopics}</span>
                    <span>مُتقَن: {sem.masteredTopics}/{sem.totalTopics}</span>
                    <span>الدقة: {sem.totalAttempts > 0 ? `${sem.accuracyPercent}%` : '—'}</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-[#134e5e] dark:bg-[#5eaec2]" style={{ width: `${sem.completionPercent}%` }} />
                  </div>
                </button>
              ))}
            </section>
          )}

          {/* Unit & Type Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                الدقة حسب الوحدة
              </h2>
              <div className="space-y-4">
                {data.byUnit.map((u) => (
                  <div key={u.unitId} className="space-y-1">
                    <div className="flex justify-between gap-2 text-sm">
                      <span className="text-slate-800 dark:text-slate-100 min-w-0">
                        {scope === 'all' && u.semesterTitle ? (
                          <span className="text-xs text-[#b5652b] dark:text-[#e59862] ml-1.5">
                            ({u.semesterId === 'sem1' ? 'ف1' : 'ف2'})
                          </span>
                        ) : null}
                        {u.title}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                        {u.attempts > 0 ? `${u.accuracyPercent}% (${u.correct}/${u.attempts})` : '—'}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full bg-[#134e5e] dark:bg-[#5eaec2]" style={{ width: `${u.accuracyPercent}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                الأداء حسب نوع السؤال
              </h2>
              {data.byType.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                  لم تُسجل محاولات موضوعية بعد لعرض المقارنة بين أنواع الأسئلة.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {data.byType.map((t) => (
                    <div key={t.type} className="py-2.5 flex justify-between">
                      <span className="text-slate-800 dark:text-slate-100">
                        {QUESTION_TYPE_LABELS[t.type as QuestionType] ?? t.type}
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {t.accuracyPercent}% ({t.correct}/{t.attempts})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Essay Evaluations Summary */}
          {data.essayStats && (
            <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    تقييمات الأسئلة المقالية
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    نتائج التصحيح التكويني الاسترشادي للأسئلة المقالية منفصلة عن الدقة الموضوعية.
                  </p>
                </div>
                {data.essayStats.gradedCount > 0 && (
                  <div className="font-mono text-lg font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4]">
                    متوسط التقييم: {data.essayStats.avgScorePercent}%
                  </div>
                )}
              </div>
              {data.essayStats.gradedCount === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  لم تقم بتصحيح أي سؤال مقالي بعد في هذا النطاق.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center text-xs sm:text-sm">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50">
                    <div className="text-slate-500 dark:text-slate-400">المصححة</div>
                    <div className="font-mono font-bold text-lg text-slate-900 dark:text-white mt-0.5">{data.essayStats.gradedCount}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20">
                    <div className="text-emerald-800 dark:text-emerald-300">صحيحة بالكامل</div>
                    <div className="font-mono font-bold text-lg text-emerald-700 dark:text-emerald-400 mt-0.5">{data.essayStats.byStatus.correct}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20">
                    <div className="text-amber-800 dark:text-amber-300">صحيحة جزئياً</div>
                    <div className="font-mono font-bold text-lg text-amber-700 dark:text-amber-400 mt-0.5">{data.essayStats.byStatus.partial}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/20">
                    <div className="text-rose-800 dark:text-rose-300">خاطئة</div>
                    <div className="font-mono font-bold text-lg text-rose-700 dark:text-rose-400 mt-0.5">{data.essayStats.byStatus.incorrect}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/70">
                    <div className="text-slate-600 dark:text-slate-300">غير كافية</div>
                    <div className="font-mono font-bold text-lg text-slate-700 dark:text-slate-200 mt-0.5">{data.essayStats.byStatus.insufficient}</div>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Strong vs Weak Topics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
                نقاط القوة
              </h2>
              {data.strongTopics.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">ستظهر الموضوعات القوية عند تحقيق دقة 75% فأكثر.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {data.strongTopics.map((t) => (
                    <li key={t.topicId} className="py-2.5 flex justify-between gap-2">
                      <div>
                        {onOpenTopic ? (
                          <button
                            type="button"
                            onClick={() => onOpenTopic(t.topicId)}
                            className="font-medium text-slate-900 dark:text-white hover:text-[#134e5e] dark:hover:text-[#5eaec2] text-right"
                          >
                            {t.topicTitle}
                          </button>
                        ) : (
                          <div className="font-medium text-slate-900 dark:text-white">{t.topicTitle}</div>
                        )}
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t.semesterTitle ? `${t.semesterTitle} · ` : ''}{t.lessonTitle}
                        </div>
                      </div>
                      <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {t.mastery.accuracyPercent}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
                موضوعات تحتاج إلى مراجعة
              </h2>
              {data.weakTopics.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">لا توجد موضوعات ضعيفة مرصودة حالياً.</p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                  {data.weakTopics.map((t) => (
                    <li key={t.topicId} className="py-2.5 flex justify-between gap-2">
                      <div>
                        {onOpenTopic ? (
                          <button
                            type="button"
                            onClick={() => onOpenTopic(t.topicId)}
                            className="font-medium text-slate-900 dark:text-white hover:text-[#134e5e] dark:hover:text-[#5eaec2] text-right"
                          >
                            {t.topicTitle}
                          </button>
                        ) : (
                          <div className="font-medium text-slate-900 dark:text-white">{t.topicTitle}</div>
                        )}
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {t.semesterTitle ? `${t.semesterTitle} · ` : ''}{t.lessonTitle}
                        </div>
                      </div>
                      <span className="font-mono font-bold tabular-nums text-amber-700 dark:text-amber-400">
                        {t.mastery.accuracyPercent}%
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Neutral Recent Activity Log */}
          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">سجل النشاط التعليمي</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                أحدث خطوات الدراسة والتطبيق والاختبارات المسجلة في حسابك.
              </p>
            </div>
            {data.recentEvents.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-2">لا توجد أنشطة مسجلة بعد.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm">
                {data.recentEvents.map((ev) => (
                  <li key={ev.id} className="py-2 flex items-center justify-between gap-3">
                    <span className="text-slate-800 dark:text-slate-200">
                      {EVENT_LABELS[ev.eventType] ?? ev.eventType}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      {formatDateAr(ev.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
