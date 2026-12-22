import { AlertCircle, CheckCircle2, Clock, Flag, PlayCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ExamAttempt, ExamConfig, ExamTemplate, PublicQuestion, QuestionType, SemesterId } from '../../shared/types';
import { QuestionRenderer, type StudentAnswerValue } from '../components/QuestionRenderer';
import { api, type EnrichedCurriculum } from '../lib/api';
import {
  EXAM_TYPE_LABELS,
  formatAnswerForDisplay,
  formatDateAr,
  formatSecondsClock,
  QUESTION_TYPE_LABELS,
  SEMESTER_LABELS,
  SEMESTER_SHORT_LABELS,
} from '../lib/labels';

interface ExamsViewProps {
  curriculum: EnrichedCurriculum;
  onRefreshDashboard: () => void;
  onOpenLesson: (lessonId: string) => void;
  onOpenTopic?: (topicId: string) => void;
  initialAttempt?: { attempt: ExamAttempt; questions: PublicQuestion[] } | null;
  onClearInitialAttempt?: () => void;
}

type AttemptSummary = {
  id: string;
  semesterId?: SemesterId | 'all';
  title: string;
  examType: ExamConfig['examType'];
  questionCount: number;
  answeredCount: number;
  status: ExamAttempt['status'];
  startedAt: string;
  expiresAt: string;
  submittedAt?: string;
  objectiveScorePercent: number | null;
};

export function ExamsView({
  curriculum,
  onRefreshDashboard,
  onOpenLesson,
  onOpenTopic,
  initialAttempt,
  onClearInitialAttempt,
}: ExamsViewProps) {
  const [templates, setTemplates] = useState<ExamTemplate[]>([]);
  const [history, setHistory] = useState<AttemptSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Active or reviewed exam attempt
  const [activeAttempt, setActiveAttempt] = useState<ExamAttempt | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<PublicQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [reviewScreen, setReviewScreen] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Custom builder & lobby filter state
  const [templateFilter, setTemplateFilter] = useState<'all' | 'sem1' | 'sem2' | 'full_year'>('all');
  const [customScope, setCustomScope] = useState<'full_year' | 'sem1' | 'sem2'>('sem1');
  const [customUnitId, setCustomUnitId] = useState('');
  const [customCount, setCustomCount] = useState(12);
  const [customDuration, setCustomDuration] = useState(20);
  const [includeEssays, setIncludeEssays] = useState(true);

  const loadLobby = async () => {
    setLoading(true);
    setError(null);
    try {
      const [tplRes, attRes] = await Promise.all([api.getExamTemplates(), api.getExamAttempts()]);
      setTemplates(tplRes.templates);
      setHistory(attRes.attempts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل الاختبارات.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLobby();
  }, []);

  useEffect(() => {
    if (initialAttempt) {
      setActiveAttempt(initialAttempt.attempt);
      setActiveQuestions(initialAttempt.questions);
      setCurrentIdx(0);
      setReviewScreen(false);
      onClearInitialAttempt?.();
    }
  }, [initialAttempt, onClearInitialAttempt]);

  // Server-authoritative countdown timer
  useEffect(() => {
    if (!activeAttempt || activeAttempt.status !== 'in_progress') return;
    const updateTimer = () => {
      const diff = Math.floor((new Date(activeAttempt.expiresAt).getTime() - Date.now()) / 1000);
      setSecondsLeft(Math.max(0, diff));
    };
    updateTimer();
    const id = setInterval(updateTimer, 1000);
    return () => clearInterval(id);
  }, [activeAttempt]);

  const handleStartExam = async (config: Partial<ExamConfig>) => {
    setError(null);
    try {
      const res = await api.startExam(config);
      setActiveAttempt(res.attempt);
      setActiveQuestions(res.questions);
      setCurrentIdx(0);
      setReviewScreen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر بدء الاختبار.');
    }
  };

  const handleResumeOrView = async (attemptId: string) => {
    setError(null);
    try {
      const res = await api.getExamAttempt(attemptId);
      setActiveAttempt(res.attempt);
      setActiveQuestions(res.questions);
      setCurrentIdx(0);
      setReviewScreen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر فتح محاولة الاختبار.');
    }
  };

  const handleAnswerChange = async (questionId: string, val: StudentAnswerValue) => {
    if (!activeAttempt || activeAttempt.status !== 'in_progress') return;
    setActiveAttempt((prev) =>
      prev ? { ...prev, answers: { ...prev.answers, [questionId]: val } } : prev
    );
    try {
      await api.saveExamAnswer(activeAttempt.id, { questionId, answer: val });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ الإجابة مؤقتاً.');
    }
  };

  const handleToggleFlag = async (questionId: string) => {
    if (!activeAttempt || activeAttempt.status !== 'in_progress') return;
    const isFlagged = activeAttempt.flaggedIds.includes(questionId);
    const nextFlags = isFlagged
      ? activeAttempt.flaggedIds.filter((id) => id !== questionId)
      : [...activeAttempt.flaggedIds, questionId];
    setActiveAttempt((prev) => (prev ? { ...prev, flaggedIds: nextFlags } : prev));
    await api.saveExamAnswer(activeAttempt.id, { questionId, flagged: !isFlagged }).catch(() => undefined);
  };

  const handleSubmitExam = async () => {
    if (!activeAttempt || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.submitExam(activeAttempt.id);
      setActiveAttempt(res.attempt);
      setReviewScreen(false);
      onRefreshDashboard();
      loadLobby();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تسليم الاختبار.');
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------------------------------------------------
  // Submitted Immutable Exam Results View
  // ---------------------------------------------------------
  if (activeAttempt && activeAttempt.status === 'submitted' && activeAttempt.result) {
    const r = activeAttempt.result;
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              نتيجة نهائية (محاولة غير قابلة للتعديل) · {activeAttempt.submittedAt ? formatDateAr(activeAttempt.submittedAt) : ''}
            </p>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white mt-0.5">
              {activeAttempt.title}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => setActiveAttempt(null)}
            className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            العودة إلى قائمة الاختبارات
          </button>
        </div>

        {/* Objective KPI Summary (Essays separated honestly!) */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">درجة الأسئلة الموضوعية</div>
            <div className="font-mono text-3xl font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4] mt-1">
              {r.objectiveScorePercent}%
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-mono tabular-nums">
              {r.objectiveCorrect} / {r.objectiveTotal} صحيح
            </div>
          </div>
          <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">إجابات خاطئة</div>
            <div className="font-mono text-3xl font-bold tabular-nums text-amber-700 dark:text-amber-400 mt-1">
              {r.objectiveIncorrect}
            </div>
          </div>
          <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">دون إجابة</div>
            <div className="font-mono text-3xl font-bold tabular-nums text-slate-700 dark:text-slate-300 mt-1">
              {r.objectiveUnanswered}
            </div>
          </div>
          <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400">الأسئلة المقالية (تكويني)</div>
            <div className="font-mono text-3xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
              {r.essayAnswered}/{r.essayTotal}
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">خارج الدرجة الموضوعية</div>
          </div>
        </section>

        {/* Semester Breakdown (for full-year or multi-semester exams) */}
        {r.bySemester && r.bySemester.length > 0 && (
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {r.bySemester.map((sb) => (
              <div
                key={sb.semesterId}
                className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-2"
              >
                <div className="flex items-center justify-between text-sm">
                  <span className="font-display font-bold text-slate-900 dark:text-white">{sb.semesterTitle}</span>
                  <span className="font-mono font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4]">
                    {sb.correct}/{sb.total} ({sb.percent}%)
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-[#134e5e] dark:bg-[#5eaec2]" style={{ width: `${sb.percent}%` }} />
                </div>
              </div>
            ))}
          </section>
        )}

        {/* Unit & Type Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
              الأداء حسب الوحدة
            </h2>
            <div className="space-y-3">
              {r.byUnit.map((u) => (
                <div key={u.unitId}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-800 dark:text-slate-100">{u.unitTitle}</span>
                    <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {u.correct}/{u.total} ({u.percent}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-[#134e5e] dark:bg-[#5eaec2]" style={{ width: `${u.percent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
              الأداء حسب نوع السؤال
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {r.byType.map((t) => (
                <div key={t.type} className="py-2 flex justify-between">
                  <span className="text-slate-700 dark:text-slate-200">{QUESTION_TYPE_LABELS[t.type]}</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-white">
                    {t.correct}/{t.total} ({t.percent}%)
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Per-Topic Breakdown */}
        {r.byTopic && r.byTopic.length > 0 && (
          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              الأداء حسب الموضوع الدراسي
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {r.byTopic.map((tp) => (
                <div key={tp.topicId} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    {onOpenTopic ? (
                      <button
                        type="button"
                        onClick={() => onOpenTopic(tp.topicId)}
                        className="text-right font-medium text-slate-800 dark:text-slate-100 hover:text-[#134e5e] dark:hover:text-[#5eaec2]"
                      >
                        {tp.topicTitle}
                      </button>
                    ) : (
                      <span className="font-medium text-slate-800 dark:text-slate-100">{tp.topicTitle}</span>
                    )}
                  </div>
                  <span
                    className={`font-mono tabular-nums shrink-0 font-semibold ${
                      tp.percent >= 75
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-[#b5652b] dark:text-[#e59862]'
                    }`}
                  >
                    {tp.correct}/{tp.total} ({tp.percent}%)
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Weak Topics / Lessons Next Step */}
        {(r.weakTopicIds?.length > 0 || r.weakLessonIds.length > 0) && (
          <section className="rounded-xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-amber-950 dark:text-amber-100">
              يُنصح بمراجعة شرح الموضوعات التي شهدت أخطاءً أكثر في هذا الاختبار.
            </div>
            <div className="flex flex-wrap gap-2">
              {onOpenTopic && r.weakTopicIds?.length > 0
                ? r.weakTopicIds.map((tId) => {
                    const tp = r.byTopic?.find((x) => x.topicId === tId);
                    return (
                      <button
                        key={tId}
                        type="button"
                        onClick={() => onOpenTopic(tId)}
                        className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100/50"
                      >
                        مراجعة: {tp?.topicTitle ?? tId}
                      </button>
                    );
                  })
                : r.weakLessonIds.map((lId) => (
                    <button
                      key={lId}
                      type="button"
                      onClick={() => onOpenLesson(lId)}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 hover:bg-amber-100/50"
                    >
                      مراجعة درس ({lId})
                    </button>
                  ))}
            </div>
          </section>
        )}

        {/* Full Question-by-Question Review */}
        <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          <div className="px-5 py-4 bg-slate-50/80 dark:bg-slate-900/40 font-display font-bold text-lg text-slate-900 dark:text-white">
            المراجعة التفصيلية لجميع أسئلة الاختبار
          </div>
          {r.reviews.map((rev, idx) => {
            const fallbackQuestion = activeQuestions.find((q) => q.id === rev.questionId);
            const resolvedOptions =
              rev.options && rev.options.length > 0 ? rev.options : fallbackQuestion?.options;
            const resolvedSourceContext = rev.sourceContext ?? fallbackQuestion?.sourceContext;
            const isMatchingType =
              (rev.type === 'matching' || rev.type === 'cause_effect') &&
              Boolean(rev.matchingPairs && rev.matchingPairs.length > 0);
            const studentMap =
              typeof rev.studentAnswer === 'object' &&
              rev.studentAnswer !== null &&
              !Array.isArray(rev.studentAnswer)
                ? (rev.studentAnswer as Record<string, string>)
                : null;
            const correctMap =
              typeof rev.correctAnswer === 'object' &&
              rev.correctAnswer !== null &&
              !Array.isArray(rev.correctAnswer)
                ? (rev.correctAnswer as Record<string, string>)
                : null;
            const isObjective = rev.type !== 'essay';

            return (
              <div key={rev.questionId} className="p-4 sm:p-5 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    {rev.type === 'essay' ? (
                      <AlertCircle className="w-5 h-5 text-[#134e5e] dark:text-[#7ac2d4] shrink-0 mt-0.5" />
                    ) : rev.isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs text-slate-500 dark:text-slate-400 mb-0.5">
                        سؤال {idx + 1} · {QUESTION_TYPE_LABELS[rev.type as QuestionType]} · {rev.sourcePageRef}
                      </div>
                      <p className="font-semibold text-base text-slate-900 dark:text-white leading-relaxed">
                        {rev.prompt}
                      </p>
                    </div>
                  </div>
                </div>

                {resolvedSourceContext && (
                  <blockquote className="sm:mr-7 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border-r-4 border-[#134e5e]/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                    {resolvedSourceContext}
                  </blockquote>
                )}

                {isMatchingType && rev.matchingPairs ? (
                  <div className="sm:mr-7 space-y-2">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      مقارنة المطابقة والتوصيل
                    </div>
                    <ul className="space-y-2">
                      {rev.matchingPairs.map((pair) => {
                        const studentVal = studentMap?.[pair.id] ?? '';
                        const expectedVal = correctMap?.[pair.id] ?? pair.match;
                        const pairCorrect =
                          !rev.isUnanswered && studentVal.trim() === expectedVal.trim();
                        return (
                          <li
                            key={pair.id}
                            className={`p-3 rounded-xl border text-xs sm:text-sm space-y-1 ${
                              pairCorrect
                                ? 'bg-emerald-50/60 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800/60'
                                : 'bg-amber-50/60 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800/60'
                            }`}
                          >
                            <div className="font-semibold text-slate-900 dark:text-white">
                              {pair.prompt}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs sm:text-sm">
                              <div>
                                <span className="text-slate-500 dark:text-slate-400">إجابتك: </span>
                                <span
                                  className={
                                    pairCorrect
                                      ? 'font-medium text-emerald-800 dark:text-emerald-300'
                                      : 'font-medium text-rose-800 dark:text-rose-300'
                                  }
                                >
                                  {rev.isUnanswered || !studentVal ? 'لم تُقدَّم إجابة' : studentVal}
                                </span>
                              </div>
                              <div>
                                <span className="text-slate-500 dark:text-slate-400">الصحيح: </span>
                                <span className="font-semibold text-slate-900 dark:text-white">
                                  {expectedVal}
                                </span>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm sm:pr-7">
                    <div
                      className={`p-3 rounded-xl border ${
                        !isObjective
                          ? 'bg-slate-50/70 border-slate-200 dark:bg-slate-900/40 dark:border-slate-700'
                          : rev.isCorrect
                            ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800/60'
                            : 'bg-rose-50/60 border-rose-200 dark:bg-rose-950/20 dark:border-rose-800/60'
                      }`}
                    >
                      <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-0.5">
                        إجابتك:
                      </span>
                      <span
                        className={`font-semibold leading-relaxed ${
                          !isObjective
                            ? 'text-slate-800 dark:text-slate-200 font-normal whitespace-pre-line'
                            : rev.isCorrect
                              ? 'text-emerald-900 dark:text-emerald-200'
                              : 'text-rose-900 dark:text-rose-200'
                        }`}
                      >
                        {rev.isUnanswered
                          ? 'لم تُقدَّم إجابة'
                          : formatAnswerForDisplay(
                              rev.studentAnswer,
                              rev.type,
                              resolvedOptions,
                              rev.matchingPairs
                            )}
                      </span>
                    </div>
                    {isObjective && (
                      <div className="p-3 rounded-xl border bg-emerald-50/60 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800/60">
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 block mb-0.5">
                          الإجابة الصحيحة:
                        </span>
                        <span className="font-semibold text-emerald-950 dark:text-emerald-100 leading-relaxed">
                          {formatAnswerForDisplay(
                            rev.correctAnswer,
                            rev.type,
                            resolvedOptions,
                            rev.matchingPairs
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {isObjective &&
                  !rev.isCorrect &&
                  !rev.isUnanswered &&
                  rev.misconceptionNote &&
                  rev.misconceptionNote.trim() !== (rev.explanation ?? '').trim() && (
                    <div className="sm:mr-7 p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/50 text-xs sm:text-sm">
                      <span className="font-semibold text-amber-900 dark:text-amber-300">
                        {rev.type === 'true_false' ? 'تصحيح العبارة: ' : 'سبب اللبس في اختيارك: '}
                      </span>
                      <span className="text-slate-800 dark:text-slate-200 leading-relaxed">
                        {rev.misconceptionNote}
                      </span>
                    </div>
                  )}

                {rev.explanation && (
                  <p className="text-sm text-slate-700 dark:text-slate-300 sm:pr-7 leading-relaxed">
                    <strong className="text-slate-900 dark:text-white">الشرح: </strong>
                    {rev.explanation}
                  </p>
                )}

                {isObjective && rev.optionExplanations && rev.optionExplanations.length > 0 && (
                  <details className="sm:mr-7 rounded-xl bg-slate-50/80 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-700/80 overflow-hidden group">
                    <summary className="px-3.5 py-2.5 cursor-pointer text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] select-none hover:bg-slate-100/70 dark:hover:bg-slate-800/60">
                      عرض جميع الخيارات ({rev.optionExplanations.length}) وتحليل سبب صحة الصواب وخطأ البدائل
                    </summary>
                    <ul className="p-3 pt-1 space-y-2 border-t border-slate-200/70 dark:border-slate-700/70">
                      {rev.optionExplanations.map((opt) => {
                        const isPicked =
                          !rev.isUnanswered && String(rev.studentAnswer) === opt.id;
                        return (
                          <li
                            key={opt.id}
                            className={`p-2.5 rounded-lg border text-xs sm:text-sm ${
                              opt.isCorrect
                                ? 'bg-emerald-50/75 border-emerald-200 dark:bg-emerald-950/25 dark:border-emerald-800/60'
                                : isPicked
                                  ? 'bg-rose-50/75 border-rose-200 dark:bg-rose-950/25 dark:border-rose-800/60'
                                  : 'bg-white/80 border-slate-200/80 dark:bg-[#141e22] dark:border-slate-700/70'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900 dark:text-white">
                              <span>
                                {opt.isCorrect ? '✓ ' : isPicked ? '✗ ' : '• '}
                                ({opt.id}) {opt.text}
                              </span>
                              <span
                                className={`text-[11px] font-medium ${
                                  opt.isCorrect
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : isPicked
                                      ? 'text-rose-700 dark:text-rose-400'
                                      : 'text-slate-500 dark:text-slate-400'
                                }`}
                              >
                                {opt.isCorrect
                                  ? isPicked
                                    ? 'اختيارك · الخيار الصحيح'
                                    : 'الخيار الصحيح'
                                  : isPicked
                                    ? 'اختيارك'
                                    : 'خيار غير صحيح'}
                              </span>
                            </div>
                            <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                              {opt.explanation}
                            </p>
                          </li>
                        );
                      })}
                    </ul>
                  </details>
                )}

                {rev.type === 'essay' && rev.formativeEvaluation && (
                  <div className="sm:mr-7 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm space-y-2">
                    <div className="font-semibold text-[#134e5e] dark:text-[#7ac2d4]">
                      تقييم تكويني استرشادي (غير رسمي):{' '}
                      <span className="font-mono tabular-nums">
                        {typeof rev.formativeEvaluation.score === 'number'
                          ? rev.formativeEvaluation.score
                          : rev.formativeEvaluation.formativeScore}
                        /{rev.formativeEvaluation.maxScore}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">
                      {rev.formativeEvaluation.disclaimer}
                    </p>
                    {rev.formativeEvaluation.explanation && (
                      <p className="text-slate-800 dark:text-slate-200 leading-relaxed">
                        {rev.formativeEvaluation.explanation}
                      </p>
                    )}
                    {rev.modelAnswerOutline && (
                      <p className="text-slate-700 dark:text-slate-200 pt-1">
                        <strong>النموذج المقترح:</strong> {rev.modelAnswerOutline}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      </div>
    );
  }

  // ---------------------------------------------------------
  // Active Exam Runner (NO answers, NO hints, NO explanations!)
  // ---------------------------------------------------------
  if (activeAttempt && activeAttempt.status === 'in_progress') {
    const answeredIds = new Set(Object.keys(activeAttempt.answers).filter((k) => {
      const v = activeAttempt.answers[k];
      if (v === undefined || v === null) return false;
      if (typeof v === 'string') return v.trim().length > 0;
      if (Array.isArray(v)) return v.some((x) => String(x).trim().length > 0);
      if (typeof v === 'object') return Object.values(v).some((x) => String(x).trim().length > 0);
      return true;
    }));
    const unansweredCount = activeQuestions.length - answeredIds.size;

    if (reviewScreen) {
      return (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                مراجعة قبل التسليم النهائي
              </h1>
              <span className="inline-flex items-center gap-1.5 font-mono text-sm font-bold tabular-nums text-[#b5652b] dark:text-[#e59862]">
                <Clock className="w-4 h-4" />
                {formatSecondsClock(secondsLeft)}
              </span>
            </div>

            <p className="text-sm text-slate-600 dark:text-slate-300">
              أجبت عن <strong className="font-mono tabular-nums">{answeredIds.size}</strong> من{' '}
              <strong className="font-mono tabular-nums">{activeQuestions.length}</strong> سؤالاً.{' '}
              {unansweredCount > 0 ? `لا يزال لديك ${unansweredCount} أسئلة دون إجابة.` : 'أجبت عن جميع الأسئلة!'}
              {' '}بعد التسليم النهائي لا يمكن تعديل الإجابات.
            </p>

            <div className="grid grid-cols-5 sm:grid-cols-8 gap-2">
              {activeQuestions.map((q, i) => {
                const isDone = answeredIds.has(q.id);
                const isFlagged = activeAttempt.flaggedIds.includes(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => {
                      setCurrentIdx(i);
                      setReviewScreen(false);
                    }}
                    className={`h-11 rounded-lg border font-mono text-sm font-bold tabular-nums relative ${
                      isDone
                        ? 'bg-[#e6f0f2] border-[#134e5e] text-[#0e3d4a] dark:bg-[#1f343c] dark:border-[#5eaec2] dark:text-white'
                        : 'bg-white border-slate-300 text-slate-600 dark:bg-[#0f171a] dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {i + 1}
                    {isFlagged && (
                      <Flag className="w-3 h-3 text-[#b5652b] absolute top-1 left-1" fill="currentColor" />
                    )}
                  </button>
                );
              })}
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-sm text-red-800 dark:text-red-200">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleSubmitExam}
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white font-display font-bold text-sm sm:text-base disabled:opacity-50"
              >
                {submitting ? 'جارٍ التصحيح والتسليم...' : 'تسليم الاختبار نهائياً'}
              </button>
              <button
                type="button"
                onClick={() => setReviewScreen(false)}
                className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 text-sm font-medium"
              >
                العودة للأسئلة
              </button>
            </div>
          </div>
        </div>
      );
    }

    const q = activeQuestions[currentIdx];
    const isFlagged = q ? activeAttempt.flaggedIds.includes(q.id) : false;

    return (
      <div className="max-w-4xl mx-auto space-y-5">
        {/* Sticky Exam Bar */}
        <div className="bg-white dark:bg-[#141e22] rounded-xl border border-slate-200 dark:border-slate-800 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs text-slate-500 dark:text-slate-400">وضع الاختبار — لا تظهر التصحيحات قبل التسليم</div>
            <div className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white truncate">
              {activeAttempt.title}
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="font-mono text-xs sm:text-sm tabular-nums text-slate-600 dark:text-slate-300">
              {answeredIds.size}/{activeQuestions.length} مُجاب
            </span>
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-sm sm:text-base font-bold tabular-nums ${
                secondsLeft <= 120 ? 'text-red-700 dark:text-red-400' : 'text-[#134e5e] dark:text-[#7ac2d4]'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatSecondsClock(secondsLeft)}
            </span>
            <button
              type="button"
              onClick={() => setReviewScreen(true)}
              className="px-3.5 py-2 rounded-lg bg-[#b5652b] hover:bg-[#964f1d] text-white text-xs sm:text-sm font-semibold whitespace-nowrap"
            >
              مراجعة وتسليم
            </button>
          </div>
        </div>

        {/* Question Card */}
        {q && (
          <article className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
              <span>
                سؤال {currentIdx + 1} من {activeQuestions.length} · {QUESTION_TYPE_LABELS[q.type]}
              </span>
              <button
                type="button"
                onClick={() => handleToggleFlag(q.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-medium ${
                  isFlagged
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Flag className="w-3.5 h-3.5" fill={isFlagged ? 'currentColor' : 'none'} />
                <span>{isFlagged ? 'مُعلَّم للمراجعة' : 'علّم للمراجعة'}</span>
              </button>
            </div>

            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white leading-relaxed mb-6">
              {q.prompt}
            </h2>

            <QuestionRenderer
              question={q}
              value={activeAttempt.answers[q.id]}
              onChange={(val) => handleAnswerChange(q.id, val)}
            />

            <div className="mt-7 flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-medium text-slate-800 dark:text-slate-100 disabled:opacity-40"
              >
                السابق
              </button>

              {currentIdx + 1 < activeQuestions.length ? (
                <button
                  type="button"
                  onClick={() => setCurrentIdx((i) => i + 1)}
                  className="px-5 py-2.5 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm font-semibold"
                >
                  التالي
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setReviewScreen(true)}
                  className="px-5 py-2.5 rounded-xl bg-[#b5652b] hover:bg-[#964f1d] text-white text-sm font-semibold"
                >
                  مراجعة الإجابات والتسليم
                </button>
              )}
            </div>
          </article>
        )}

        {/* Quick Question Navigator */}
        <div className="flex flex-wrap gap-2">
          {activeQuestions.map((item, i) => {
            const active = i === currentIdx;
            const done = answeredIds.has(item.id);
            const flagged = activeAttempt.flaggedIds.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentIdx(i)}
                className={`w-9 h-9 rounded-lg border text-xs font-mono font-bold tabular-nums relative ${
                  active
                    ? 'bg-[#134e5e] border-[#134e5e] text-white'
                    : done
                      ? 'bg-[#e6f0f2] border-[#134e5e]/40 text-[#0e3d4a] dark:bg-[#1f343c] dark:text-white'
                      : 'bg-white border-slate-300 text-slate-600 dark:bg-[#141e22] dark:border-slate-700 dark:text-slate-300'
                }`}
              >
                {i + 1}
                {flagged && (
                  <span className="w-2 h-2 rounded-full bg-[#b5652b] absolute -top-0.5 -left-0.5" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------
  // Exams Lobby (Templates + Custom Builder + History)
  // ---------------------------------------------------------
  return (
    <div className="space-y-8">
      <header className="space-y-1.5">
        <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
          الاختبارات
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-3xl">
          وضع اختبار منفصل عن التدريب: توقيت محكوم من الخادم، توزيع متوازن على الوحدات دون تكرار أسئلة، ولا تظهر التصحيحات أو الشروحات إلا بعد التسليم النهائي.
        </p>
      </header>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Semester Filter Tabs for Templates */}
      <nav aria-label="تصفية نماذج الاختبارات" className="flex flex-wrap items-center gap-5 border-b border-slate-200 dark:border-slate-800 text-sm">
        {[
          { key: 'all' as const, label: 'جميع الاختبارات' },
          { key: 'full_year' as const, label: 'العام الدراسي الشامل' },
          { key: 'sem1' as const, label: 'الفصل الدراسي الأول' },
          { key: 'sem2' as const, label: 'الفصل الدراسي الثاني' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTemplateFilter(t.key)}
            className={`pb-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
              templateFilter === t.key
                ? 'border-[#134e5e] text-[#134e5e] dark:border-[#5eaec2] dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </nav>

      {/* Templates Grid */}
      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-8 text-center text-sm text-slate-500">جارٍ تحميل نماذج الاختبارات...</div>
        ) : (
          templates
            .filter((tpl) => {
              if (templateFilter === 'all') return true;
              if (templateFilter === 'full_year') return tpl.config.examType === 'full_year' || tpl.semesterId === 'all';
              return tpl.semesterId === templateFilter;
            })
            .map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#b5652b] dark:text-[#e59862]">
                    {SEMESTER_LABELS[tpl.semesterId] ?? tpl.semesterId} · {EXAM_TYPE_LABELS[tpl.config.examType] ?? tpl.config.examType}
                  </div>
                  <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white leading-snug">
                    {tpl.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {tpl.description}
                  </p>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    {tpl.config.questionCount} سؤالاً · {tpl.config.durationMinutes} دقيقة
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleStartExam({ ...tpl.config, title: tpl.title })}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm font-semibold transition-colors"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>ابدأ الاختبار</span>
                </button>
              </div>
            ))
        )}
      </section>

      {/* Custom Exam Builder */}
      <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
        <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
          بناء اختبار مخصص
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 text-sm">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              الفصل الدراسي
            </label>
            <select
              value={customScope}
              onChange={(e) => {
                setCustomScope(e.target.value as 'full_year' | 'sem1' | 'sem2');
                setCustomUnitId('');
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-slate-900 dark:text-white"
            >
              <option value="sem1">الفصل الدراسي الأول</option>
              <option value="sem2">الفصل الدراسي الثاني</option>
              <option value="full_year">العام الدراسي كله (متوازن)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              نطاق الوحدات
            </label>
            <select
              value={customUnitId}
              disabled={customScope === 'full_year'}
              onChange={(e) => setCustomUnitId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-slate-900 dark:text-white disabled:opacity-50"
            >
              <option value="">
                {customScope === 'full_year' ? 'جميع وحدات الفصلين (متوازن)' : 'جميع وحدات الفصل (متوازن)'}
              </option>
              {curriculum.units
                .filter((u) => customScope === 'full_year' || u.semesterId === customScope)
                .map((u) => (
                  <option key={u.id} value={u.id}>
                    الوحدة {u.order}: {u.title}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              عدد الأسئلة
            </label>
            <select
              value={customCount}
              onChange={(e) => setCustomCount(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-slate-900 dark:text-white"
            >
              <option value={10}>10 أسئلة (سريع)</option>
              <option value={12}>12 سؤالاً</option>
              <option value={18}>18 سؤالاً</option>
              <option value={30}>30 سؤالاً (شامل)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              المدة (بالدقائق)
            </label>
            <select
              value={customDuration}
              onChange={(e) => setCustomDuration(Number(e.target.value))}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-slate-900 dark:text-white"
            >
              <option value={10}>10 دقائق</option>
              <option value={20}>20 دقيقة</option>
              <option value={35}>35 دقيقة</option>
              <option value={50}>50 دقيقة</option>
            </select>
          </div>
          <div className="flex items-end">
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200 pb-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeEssays}
                onChange={(e) => setIncludeEssays(e.target.checked)}
                className="w-4 h-4 accent-[#134e5e]"
              />
              <span>تضمين أسئلة مقالية</span>
            </label>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            if (customScope === 'full_year') {
              handleStartExam({
                title: 'اختبار مخصص للعام الدراسي الشامل',
                examType: 'full_year',
                semesterIds: ['sem1', 'sem2'],
                questionCount: customCount,
                durationMinutes: customDuration,
                includeEssays,
              });
            } else {
              handleStartExam({
                title: customUnitId
                  ? `اختبار وحدة مخصص (${SEMESTER_SHORT_LABELS[customScope]})`
                  : `اختبار شامل (${SEMESTER_LABELS[customScope]})`,
                examType: customUnitId ? 'unit' : 'semester',
                semesterId: customScope,
                unitIds: customUnitId ? [customUnitId] : undefined,
                questionCount: customCount,
                durationMinutes: customDuration,
                includeEssays,
              });
            }
          }}
          className="px-5 py-2.5 rounded-xl bg-[#b5652b] hover:bg-[#964f1d] text-white text-sm font-semibold"
        >
          إنشاء وبدء الاختبار المخصص
        </button>
      </section>

      {/* Previous Attempts */}
      {history.length > 0 && (
        <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
            سجل محاولات الاختبار
          </div>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {history.map((att) => (
              <li key={att.id} className="p-4 sm:px-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white">
                    {att.title}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {att.semesterId ? `${SEMESTER_SHORT_LABELS[att.semesterId] ?? ''} · ` : ''}
                    {att.status === 'submitted' ? 'مُسلَّم' : 'قيد التنفيذ'} · {formatDateAr(att.startedAt)} ·{' '}
                    <span className="font-mono tabular-nums">{att.answeredCount}/{att.questionCount}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {att.objectiveScorePercent !== null && (
                    <span className="font-mono font-bold text-sm tabular-nums text-[#134e5e] dark:text-[#7ac2d4]">
                      {att.objectiveScorePercent}%
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleResumeOrView(att.id)}
                    className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {att.status === 'submitted' ? 'عرض التقرير' : 'استكمال'}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
