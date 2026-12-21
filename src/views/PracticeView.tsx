import { ArrowRight, Bookmark, CheckCircle2, Lightbulb } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PracticeFeedbackResponse, PracticeSession, PublicQuestion } from '../../shared/types';
import { FeedbackPanel } from '../components/FeedbackPanel';
import { QuestionRenderer, type StudentAnswerValue } from '../components/QuestionRenderer';
import { api } from '../lib/api';
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  SEMESTER_SHORT_LABELS,
  SKILL_LABELS,
  SOURCE_CLASSIFICATION_LABELS,
} from '../lib/labels';

interface PracticeViewProps {
  session: PracticeSession;
  sessionLabel?: string;
  questions: PublicQuestion[];
  aiAvailable: boolean;
  onExit: () => void;
  onBackToTopic?: (topicId: string) => void;
  onRefreshDashboard: () => void;
}

export function PracticeView({
  session,
  sessionLabel,
  questions: initialQuestions,
  aiAvailable,
  onExit,
  onBackToTopic,
  onRefreshDashboard,
}: PracticeViewProps) {
  const [questions, setQuestions] = useState<PublicQuestion[]>(initialQuestions);
  const [index, setIndex] = useState(Math.min(session.currentIndex, initialQuestions.length - 1));
  const [answer, setAnswer] = useState<StudentAnswerValue | undefined>(undefined);
  const [feedback, setFeedback] = useState<PracticeFeedbackResponse | null>(null);
  const [hintText, setHintText] = useState<string | null>(null);
  const [hintUsed, setHintUsed] = useState(false);
  const [loadingHint, setLoadingHint] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aiFailedOfferLocal, setAiFailedOfferLocal] = useState(false);
  const [answeredCount, setAnsweredCount] = useState(session.answeredIds.length);
  const [completed, setCompleted] = useState(false);
  const startTimeRef = useRef<number>(Date.now());

  const currentQuestion = questions[index];

  useEffect(() => {
    setAnswer(undefined);
    setFeedback(null);
    setHintText(null);
    setHintUsed(false);
    setError(null);
    setAiFailedOfferLocal(false);
    startTimeRef.current = Date.now();
  }, [currentQuestion?.id]);

  if (!currentQuestion || completed) {
    return (
      <div className="max-w-2xl mx-auto bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
        <CheckCircle2 className="w-12 h-12 text-emerald-600 dark:text-emerald-400 mx-auto" />
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
          اكتملت جلسة التدريب
        </h1>
        <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
          أجبت عن {answeredCount} سؤالاً في هذه الجلسة. تم تحديث إتقان الموضوعات ودفتر الأخطاء تلقائياً.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              onRefreshDashboard();
              onExit();
            }}
            className="px-5 py-2.5 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm font-semibold"
          >
            العودة والمتابعة
          </button>
        </div>
      </div>
    );
  }

  const hasAnswer = () => {
    if (answer === undefined || answer === null) return false;
    if (typeof answer === 'boolean') return true;
    if (typeof answer === 'string') return answer.trim().length > 0;
    if (Array.isArray(answer)) return answer.some((x) => x.trim().length > 0);
    if (typeof answer === 'object') return Object.values(answer).some((v) => v.trim().length > 0);
    return false;
  };

  const handleRequestHint = async () => {
    if (hintText || loadingHint) return;
    setLoadingHint(true);
    setError(null);
    try {
      const res = await api.getHint(currentQuestion.id);
      setHintText(res.hint);
      setHintUsed(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل التلميح.');
    } finally {
      setLoadingHint(false);
    }
  };

  const handleToggleBookmark = async () => {
    try {
      const res = await api.toggleBookmark(currentQuestion.id);
      setQuestions((prev) =>
        prev.map((q) =>
          q.id === currentQuestion.id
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث المفضلة.');
    }
  };

  const handleSubmit = async (forceLocalRubric = false) => {
    if (!hasAnswer() || submitting || feedback) return;
    setSubmitting(true);
    setError(null);
    setAiFailedOfferLocal(false);
    const spent = Math.round((Date.now() - startTimeRef.current) / 1000);
    const isEssay = currentQuestion.type === 'essay';
    try {
      const res = await api.submitPracticeAnswer({
        questionId: currentQuestion.id,
        studentAnswer: answer!,
        hintUsed,
        timeSpentSeconds: spent,
        sessionId: session.id,
        useAiFeedback: isEssay ? !forceLocalRubric : false,
        context:
          session.mode === 'mistakes'
            ? 'mistakes_retry'
            : session.mode === 'revision'
              ? 'revision'
              : session.mode === 'topic'
                ? 'topic_practice'
                : 'practice',
      });
      setFeedback(res);
      setAnsweredCount((c) => c + 1);
      onRefreshDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الإجابة.');
      if (isEssay && !forceLocalRubric) {
        setAiFailedOfferLocal(true);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRetry = () => {
    setFeedback(null);
    setAnswer(undefined);
    startTimeRef.current = Date.now();
  };

  const handleNext = () => {
    if (index + 1 < questions.length) {
      setIndex((i) => i + 1);
    } else {
      setCompleted(true);
    }
  };

  const handleOpenSimilar = async (similarId: string) => {
    try {
      const existingIdx = questions.findIndex((q) => q.id === similarId);
      if (existingIdx >= 0) {
        setIndex(existingIdx);
        return;
      }
      const { question: simQ } = await api.getQuestion(similarId);
      setQuestions((prev) => {
        const copy = [...prev];
        copy.splice(index + 1, 0, simQ);
        return copy;
      });
      setIndex(index + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل السؤال المشابه.');
    }
  };

  const progressPct = Math.round(((index + 1) / questions.length) * 100);
  const bookmarked = Boolean(currentQuestion.userStatus?.bookmarked);

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => {
              onRefreshDashboard();
              if (session.mode === 'topic' && session.topicId && onBackToTopic) {
                onBackToTopic(session.topicId);
              } else {
                onExit();
              }
            }}
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#134e5e] dark:hover:text-[#7ac2d4]"
          >
            <ArrowRight className="w-4 h-4" />
            <span>
              {session.mode === 'topic' && onBackToTopic ? 'عودة إلى شرح الموضوع' : 'خروج من الجلسة'}
            </span>
          </button>
        </div>

        <span className="font-mono text-sm tabular-nums text-slate-600 dark:text-slate-300">
          سؤال {index + 1} من {questions.length}
        </span>
      </div>

      {session.mode === 'topic' && (
        <div className="text-xs text-slate-600 dark:text-slate-300 bg-[#f0f6f8] dark:bg-[#122026] border border-[#cfe0e5] dark:border-[#233d47] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="text-[#134e5e] dark:text-[#6cb8cb]">تدريب خاص بالموضوع: </strong>
            {sessionLabel || 'الموضوع الحالي'}
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            مرتب تعليمياً: من التذكر والفهم إلى التحليل والمقال
          </span>
        </div>
      )}

      {/* Progress Line */}
      <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-[#134e5e] dark:bg-[#5eaec2] transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Question Card */}
      <article className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-7">
        {/* Clean Metadata Strip (Zero static pills — dot-separated) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-5 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
            <span className="font-semibold text-[#b5652b] dark:text-[#e59862]">
              {SEMESTER_SHORT_LABELS[currentQuestion.semesterId] ?? currentQuestion.semesterId}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold text-[#134e5e] dark:text-[#7ac2d4]">
              {QUESTION_TYPE_LABELS[currentQuestion.type]}
            </span>
            <span aria-hidden="true">·</span>
            <span>{DIFFICULTY_LABELS[currentQuestion.difficulty]}</span>
            <span aria-hidden="true">·</span>
            <span>{SKILL_LABELS[currentQuestion.skill]}</span>
            <span aria-hidden="true">·</span>
            <span>{SOURCE_CLASSIFICATION_LABELS[currentQuestion.sourceClassification]}</span>
          </div>

          <button
            type="button"
            onClick={handleToggleBookmark}
            aria-label={bookmarked ? 'إزالة من المحفوظات' : 'حفظ السؤال'}
            className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1.5 rounded-lg transition-colors ${
              bookmarked
                ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                : 'text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="w-4 h-4" fill={bookmarked ? 'currentColor' : 'none'} />
            <span>{bookmarked ? 'محفوظ' : 'حفظ'}</span>
          </button>
        </div>

        {/* Question Prompt */}
        <h1 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white leading-relaxed mb-6">
          {currentQuestion.prompt}
        </h1>

        {/* Input Renderer */}
        <QuestionRenderer
          question={currentQuestion}
          value={answer}
          onChange={setAnswer}
          disabled={Boolean(feedback) || submitting}
          onSubmitShortcut={handleSubmit}
        />

        {/* Non-spoiling Hint Box */}
        {hintText && (
          <div className="mt-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-200">
            <span className="font-semibold text-[#134e5e] dark:text-[#7ac2d4]">تلميح (لا يكشف الإجابة): </span>
            {hintText}
            <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">
              تم تسجيل استخدام التلميح للتمييز بين الإجابات المستقلة والمساعدة.
            </span>
          </div>
        )}

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200 space-y-2">
            <p>{error}</p>
            {aiFailedOfferLocal && (
              <button
                type="button"
                onClick={() => handleSubmit(true)}
                className="text-xs font-semibold underline text-red-900 dark:text-red-100"
              >
                عرض تقييم محلي وفق معايير التصحيح (بدون ذكاء اصطناعي)
              </button>
            )}
          </div>
        )}

        {/* Action Buttons before submission */}
        {!feedback && (
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => handleSubmit(false)}
              disabled={!hasAnswer() || submitting}
              className="px-6 py-3 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm sm:text-base font-display font-bold disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
            >
              {currentQuestion.type === 'essay'
                ? submitting
                  ? 'جارٍ التصحيح بالذكاء الاصطناعي...'
                  : 'تصحيح الإجابة'
                : submitting
                  ? 'جارٍ التصحيح...'
                  : 'تحقق من الإجابة'}
            </button>

            <button
              type="button"
              onClick={handleRequestHint}
              disabled={Boolean(hintText) || loadingHint}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-medium disabled:opacity-50"
            >
              <Lightbulb className="w-4 h-4 text-[#b5652b] dark:text-[#e59862]" />
              <span>{hintText ? 'تم عرض التلميح' : loadingHint ? 'جارٍ التحميل...' : 'تلميح'}</span>
            </button>
          </div>
        )}
      </article>

      {/* Immediate Teaching Feedback */}
      {feedback && (
        <FeedbackPanel
          feedback={feedback}
          questionId={currentQuestion.id}
          questionType={currentQuestion.type}
          questionOptions={currentQuestion.options}
          studentAnswerText={
            typeof answer === 'string'
              ? answer
              : Array.isArray(answer)
                ? answer.join(' / ')
                : String(answer ?? '')
          }
          aiAvailable={aiAvailable}
          onRetry={handleRetry}
          onNext={handleNext}
          onOpenSimilar={handleOpenSimilar}
          hasNext={true}
        />
      )}
    </div>
  );
}
