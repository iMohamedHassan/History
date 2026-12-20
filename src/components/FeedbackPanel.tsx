import { AlertCircle, CheckCircle2, Info, RotateCcw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { PracticeFeedbackResponse, QuestionType } from '../../shared/types';
import { api } from '../lib/api';
import { formatAnswerForDisplay, MASTERY_LABELS, PROVENANCE_LABELS } from '../lib/labels';

interface FeedbackPanelProps {
  feedback: PracticeFeedbackResponse;
  questionId: string;
  questionType: QuestionType;
  questionOptions?: Array<{ id: string; text: string }>;
  studentAnswerText: string;
  aiAvailable: boolean;
  onRetry: () => void;
  onNext?: () => void;
  onOpenSimilar?: (similarQuestionId: string) => void;
  hasNext?: boolean;
}

export function FeedbackPanel({
  feedback,
  questionId,
  questionType,
  questionOptions,
  studentAnswerText,
  aiAvailable,
  onRetry,
  onNext,
  onOpenSimilar,
  hasNext = false,
}: FeedbackPanelProps) {
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const isEssay = questionType === 'essay';
  const isCorrect = feedback.isCorrect === true;

  const formattedCorrectAnswer = (() => {
    const raw = formatAnswerForDisplay(feedback.correctAnswer, questionType);
    if (questionOptions && typeof feedback.correctAnswer === 'string') {
      const match = questionOptions.find((o) => o.id === feedback.correctAnswer);
      if (match) return `${match.id} — ${match.text}`;
    }
    return raw;
  })();

  const handleAiExplain = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await api.askAiExplain(questionId, studentAnswerText);
      setAiNote(res.explanation);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'تعذر طلب شرح إضافي حالياً.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <section
      aria-live="polite"
      className={`mt-6 rounded-2xl border p-5 sm:p-6 ${
        isEssay
          ? 'bg-slate-50 border-slate-300 dark:bg-[#172227] dark:border-slate-700'
          : isCorrect
            ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/25 dark:border-emerald-800/70'
            : 'bg-amber-50/80 border-amber-200 dark:bg-amber-950/25 dark:border-amber-800/70'
      }`}
    >
      {/* Dual-coded Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
        <div className="flex items-center gap-2.5">
          {isEssay ? (
            <Info className="w-6 h-6 text-[#134e5e] dark:text-[#7ac2d4] shrink-0" />
          ) : isCorrect ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-6 h-6 text-amber-700 dark:text-amber-400 shrink-0" />
          )}
          <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            {isEssay
              ? 'تم استلام إجابتك المقالية — تقييم تكويني استرشادي'
              : isCorrect
                ? 'إجابة صحيحة — أحسنت!'
                : 'إجابة غير صحيحة — تعلّم من التصحيح'}
          </h3>
        </div>
        <span className="text-xs text-slate-600 dark:text-slate-300">
          حالة إتقان الموضوع: <strong className="font-semibold">{MASTERY_LABELS[feedback.updatedMastery.masteryLevel] ?? feedback.updatedMastery.masteryLevel}</strong>
        </span>
      </div>

      {/* Conflict / Review transparency warning */}
      {feedback.needsReview && (
        <div className="mt-4 p-3 rounded-lg bg-amber-100/80 dark:bg-amber-900/30 text-amber-950 dark:text-amber-100 text-xs sm:text-sm">
          ملاحظة مراجعة: هذا السؤال أو الإجابة يحتوي على حالة تحتاج إلى تحقق إضافي أو تعارض مسجل في سجل المصادر، وقد وُضع للمراجعة البشرية.
        </div>
      )}

      {/* Correct Answer Reveal for objective items */}
      {!isEssay && (
        <div className="mt-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">الإجابة الصحيحة</div>
          <div className="text-base font-semibold text-slate-900 dark:text-white">
            {formattedCorrectAnswer}
          </div>
        </div>
      )}

      {/* Misconception feedback when wrong */}
      {!isEssay && !isCorrect && feedback.misconceptionNote && (
        <div className="mt-4 p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/50 border border-amber-200/80 dark:border-amber-800/50">
          <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">
            لماذا قد يحدث هذا اللبس؟
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
            {feedback.misconceptionNote}
          </p>
        </div>
      )}

      {/* Core Teaching Explanation */}
      {feedback.explanation && (
        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">الشرح التاريخي</div>
          <p className="text-sm sm:text-base text-slate-800 dark:text-slate-100 leading-relaxed">
            {feedback.explanation}
          </p>
        </div>
      )}

      {/* Essay Formative Rubric Evaluation (Explicitly non-official) */}
      {isEssay && feedback.formativeEvaluation && (
        <div className="mt-5 p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-700 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h4 className="font-display font-bold text-base text-slate-900 dark:text-white">
                تحليل الإجابة وفق معايير التصحيح (Rubric)
              </h4>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                {feedback.formativeEvaluation.disclaimer}
              </p>
            </div>
            <div className="font-mono text-lg font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4]">
              {feedback.formativeEvaluation.formativeScore} / {feedback.formativeEvaluation.maxScore}
            </div>
          </div>

          <div className="space-y-2.5">
            {feedback.formativeEvaluation.criteria.map((c) => (
              <div
                key={c.criterionId}
                className="flex items-start justify-between gap-3 py-2 border-b border-slate-100 dark:border-slate-800 last:border-0"
              >
                <div className="text-sm">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {c.met ? '✓ ' : '• '}
                    {c.label}
                  </div>
                  {c.missingHint && (
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">{c.missingHint}</p>
                  )}
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                  {c.earnedPoints}/{c.maxPoints}
                </span>
              </div>
            ))}
          </div>

          <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
            <strong>ملاحظة على البناء والأسلوب:</strong> {feedback.formativeEvaluation.structureFeedback}
          </p>
        </div>
      )}

      {/* Essay Model Outline */}
      {isEssay && feedback.modelAnswerOutline && (
        <div className="mt-4 p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] mb-1.5">
            نموذج إجابة مقترح (مستخلص من المنهج — غير رسمي)
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
            {feedback.modelAnswerOutline}
          </p>
        </div>
      )}

      {/* Concept & Reinforcement Notes */}
      <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
        {feedback.conceptNote && (
          <div className="p-3 rounded-lg bg-white/75 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-700/70">
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
              المفهوم المرتبط
            </span>
            <span className="text-slate-800 dark:text-slate-100">{feedback.conceptNote}</span>
          </div>
        )}
        {feedback.reinforcementNote && (
          <div className="p-3 rounded-lg bg-white/75 dark:bg-slate-900/40 border border-slate-200/70 dark:border-slate-700/70">
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
              ملاحظة تثبيت
            </span>
            <span className="text-slate-800 dark:text-slate-100">{feedback.reinforcementNote}</span>
          </div>
        )}
      </div>

      {/* Source Provenance Line */}
      <div className="mt-4 text-xs text-slate-600 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span>المصدر: {feedback.sourceDocumentTitle}</span>
        <span aria-hidden="true">·</span>
        <span className="font-mono tabular-nums">{feedback.sourcePageRef}</span>
        <span aria-hidden="true">·</span>
        <span>{PROVENANCE_LABELS[feedback.answerProvenance]}</span>
      </div>

      {/* Optional Gemini Source-Bounded Deeper Explanation */}
      {aiAvailable && (
        <div className="mt-4 pt-3 border-t border-black/10 dark:border-white/10">
          {!aiNote ? (
            <button
              type="button"
              onClick={handleAiExplain}
              disabled={aiLoading}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#134e5e] dark:text-[#7ac2d4] hover:underline disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {aiLoading ? 'جارٍ إعداد شرح مبسّط...' : 'اطلب شرحاً مبسّطاً إضافياً مرتبطاً بمصدر الدرس'}
            </button>
          ) : (
            <div className="p-3.5 rounded-xl bg-white dark:bg-[#141e22] border border-[#134e5e]/20 text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
              <div className="text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] mb-1">
                توضيح ذكي مساعد (مستند إلى محتوى الدرس)
              </div>
              {aiNote}
            </div>
          )}
          {aiError && <p className="text-xs text-red-700 dark:text-red-400 mt-1">{aiError}</p>}
        </div>
      )}

      {/* Actions Row */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        {hasNext && onNext && (
          <button
            type="button"
            onClick={onNext}
            className="px-5 py-2.5 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm font-semibold transition-colors"
          >
            السؤال التالي
          </button>
        )}
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#141e22] text-slate-800 dark:text-slate-100 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <RotateCcw className="w-4 h-4" />
          إعادة المحاولة
        </button>
        {!isCorrect && feedback.similarQuestionId && onOpenSimilar && (
          <button
            type="button"
            onClick={() => onOpenSimilar(feedback.similarQuestionId!)}
            className="px-4 py-2.5 rounded-xl border border-[#b5652b]/50 text-[#964f1d] dark:text-[#e59862] hover:bg-amber-100/50 dark:hover:bg-amber-900/20 text-sm font-medium"
          >
            تدرب على سؤال مشابه
          </button>
        )}
      </div>
    </section>
  );
}
