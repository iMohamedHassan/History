import { AlertCircle, CheckCircle2, Info, RotateCcw, Sparkles } from 'lucide-react';
import { useState } from 'react';
import type { PracticeFeedbackResponse, QuestionType } from '../../shared/types';
import { api } from '../lib/api';
import { formatAnswerForDisplay, ESSAY_STATUS_LABELS, MASTERY_LABELS, PROVENANCE_LABELS } from '../lib/labels';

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
  const essayEval = feedback.formativeEvaluation;
  const essayStatus = essayEval?.status;
  const essayScore = typeof essayEval?.score === 'number' ? essayEval.score : essayEval?.formativeScore;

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

  const containerTone = isEssay
    ? essayStatus === 'correct'
      ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/25 dark:border-emerald-800/70'
      : essayStatus === 'incorrect'
        ? 'bg-rose-50/75 border-rose-200 dark:bg-rose-950/25 dark:border-rose-800/70'
        : essayStatus === 'partial' || essayStatus === 'insufficient'
          ? 'bg-amber-50/75 border-amber-200 dark:bg-amber-950/25 dark:border-amber-800/70'
          : 'bg-slate-50 border-slate-300 dark:bg-[#172227] dark:border-slate-700'
    : isCorrect
      ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/25 dark:border-emerald-800/70'
      : 'bg-amber-50/80 border-amber-200 dark:bg-amber-950/25 dark:border-amber-800/70';

  const statusBadgeText = isEssay
    ? essayStatus
      ? ESSAY_STATUS_LABELS[essayStatus] ?? 'تقييم تكويني استرشادي'
      : 'تم استلام إجابتك المقالية — تقييم تكويني استرشادي'
    : isCorrect
      ? 'إجابة صحيحة — أحسنت!'
      : 'إجابة غير صحيحة — تعلّم من التصحيح';

  return (
    <section
      aria-live="polite"
      className={`mt-6 rounded-2xl border p-5 sm:p-6 ${containerTone}`}
    >
      {/* Dual-coded Status Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-black/10 dark:border-white/10">
        <div className="flex items-center gap-2.5">
          {isEssay ? (
            essayStatus === 'correct' ? (
              <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0" />
            ) : essayStatus === 'incorrect' || essayStatus === 'partial' || essayStatus === 'insufficient' ? (
              <AlertCircle className={`w-6 h-6 shrink-0 ${essayStatus === 'incorrect' ? 'text-rose-700 dark:text-rose-400' : 'text-amber-700 dark:text-amber-400'}`} />
            ) : (
              <Info className="w-6 h-6 text-[#134e5e] dark:text-[#7ac2d4] shrink-0" />
            )
          ) : isCorrect ? (
            <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-6 h-6 text-amber-700 dark:text-amber-400 shrink-0" />
          )}
          <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            {statusBadgeText}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
          {isEssay && essayEval && (
            <span className="font-mono text-base font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4]">
              {essayScore} / {essayEval.maxScore}
            </span>
          )}
          <span>
            حالة إتقان الموضوع: <strong className="font-semibold">{MASTERY_LABELS[feedback.updatedMastery.masteryLevel] ?? feedback.updatedMastery.masteryLevel}</strong>
          </span>
        </div>
      </div>

      {/* Conflict / Review transparency warning */}
      {feedback.needsReview && (
        <div className="mt-4 p-3 rounded-lg bg-amber-100/80 dark:bg-amber-900/30 text-amber-950 dark:text-amber-100 text-xs sm:text-sm">
          ملاحظة مراجعة: هذا السؤال أو الإجابة يحتوي على حالة تحتاج إلى تحقق إضافي أو تعارض مسجل في سجل المصادر، وقد وُضع للمراجعة البشرية.
        </div>
      )}

      {/* Honest AI unavailable/fallback notice */}
      {isEssay && essayEval?.aiError && (
        <div className="mt-4 p-3 rounded-lg bg-amber-100/75 dark:bg-amber-900/30 border border-amber-300/70 dark:border-amber-800/60 text-amber-950 dark:text-amber-100 text-xs sm:text-sm">
          {essayEval.aiError}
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

      {/* Misconception / Correction callout when wrong */}
      {!isEssay && !isCorrect && feedback.misconceptionNote && (
        <div className="mt-4 p-3.5 rounded-xl bg-white/80 dark:bg-slate-900/50 border border-amber-200/80 dark:border-amber-800/50">
          <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">
            {questionType === 'true_false' ? 'تصحيح العبارة' : 'لماذا قد يحدث هذا اللبس؟'}
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
            {feedback.misconceptionNote}
          </p>
        </div>
      )}

      {/* Core Teaching Explanation (objective items, or essay when no separate AI explanation) */}
      {!isEssay && feedback.explanation && (
        <div className="mt-4">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">الشرح التاريخي</div>
          <p className="text-sm sm:text-base text-slate-800 dark:text-slate-100 leading-relaxed">
            {feedback.explanation}
          </p>
        </div>
      )}

      {/* Per-option explanation breakdown for MCQs & Source Analysis */}
      {!isEssay && feedback.optionExplanations && feedback.optionExplanations.length > 0 && (
        <div className="mt-4 p-4 rounded-xl bg-white/85 dark:bg-[#141e22] border border-slate-200 dark:border-slate-700 space-y-2.5">
          <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            تحليل جميع الخيارات (سبب صحة الصواب وخطأ البدائل)
          </div>
          <ul className="space-y-2">
            {feedback.optionExplanations.map((opt) => {
              const isPicked = String(feedback.attempt.studentAnswer) === opt.id;
              return (
                <li
                  key={opt.id}
                  className={`p-2.5 rounded-lg border text-xs sm:text-sm ${
                    opt.isCorrect
                      ? 'bg-emerald-50/70 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800/60'
                      : isPicked
                        ? 'bg-rose-50/70 border-rose-200 dark:bg-rose-950/20 dark:border-rose-800/60'
                        : 'bg-slate-50/70 border-slate-200/80 dark:bg-slate-900/40 dark:border-slate-700/70'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-slate-900 dark:text-white">
                    <span>
                      {opt.isCorrect ? '✓ ' : isPicked ? '✗ ' : '• '}
                      ({opt.id}) {opt.text}
                    </span>
                    <span className={`text-[11px] font-medium ${opt.isCorrect ? 'text-emerald-700 dark:text-emerald-400' : isPicked ? 'text-rose-700 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}`}>
                      {opt.isCorrect ? 'الخيار الصحيح' : isPicked ? 'اختيارك' : 'خيار غير صحيح'}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                    {opt.explanation}
                  </p>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Essay AI / Rubric Formative Evaluation (Explicitly non-official) */}
      {isEssay && essayEval && (
        <div className="mt-5 p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-700 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h4 className="font-display font-bold text-base text-slate-900 dark:text-white">
                {essayEval.source === 'gemini_source_bounded'
                  ? 'نتيجة التصحيح الذكي للإجابة المقالية'
                  : 'تحليل الإجابة وفق معايير التصحيح (محلي)'}
              </h4>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5">
                {essayEval.disclaimer}
              </p>
            </div>
            <div className="font-mono text-lg font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4]">
              {essayScore} / {essayEval.maxScore}
            </div>
          </div>

          {essayEval.correctPoints && essayEval.correctPoints.length > 0 && (
            <div className="p-3 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200/80 dark:border-emerald-800/60">
              <div className="text-xs font-semibold text-emerald-800 dark:text-emerald-300 mb-1">
                النقاط الصحيحة في إجابتك
              </div>
              <ul className="list-disc list-inside space-y-1 text-sm text-slate-800 dark:text-slate-100">
                {essayEval.correctPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {essayEval.missingPoints && essayEval.missingPoints.length > 0 && (
            <div className="p-3 rounded-lg bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60">
              <div className="text-xs font-semibold text-amber-800 dark:text-amber-300 mb-1">
                نقاط ناقصة يمكنك إضافتها
              </div>
              <ul className="list-disc list-inside space-y-1 text-sm text-slate-800 dark:text-slate-100">
                {essayEval.missingPoints.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {essayEval.mistakes && essayEval.mistakes.length > 0 && (
            <div className="p-3 rounded-lg bg-rose-50/75 dark:bg-rose-950/20 border border-rose-200/80 dark:border-rose-800/60">
              <div className="text-xs font-semibold text-rose-800 dark:text-rose-300 mb-1">
                معلومات غير دقيقة أو أخطاء
              </div>
              <ul className="list-disc list-inside space-y-1 text-sm text-slate-800 dark:text-slate-100">
                {essayEval.mistakes.map((pt, i) => (
                  <li key={i}>{pt}</li>
                ))}
              </ul>
            </div>
          )}

          {(essayEval.explanation || essayEval.structureFeedback) && (
            <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed">
              <strong className="text-slate-900 dark:text-white">التوضيح والتوجيه: </strong>
              {essayEval.explanation || essayEval.structureFeedback}
            </p>
          )}

          {essayEval.criteria.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                توزيع الدرجات وفق معايير التصحيح
              </div>
              {essayEval.criteria.map((c) => (
                <div
                  key={c.criterionId}
                  className="flex items-start justify-between gap-3 py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0"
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
          )}
        </div>
      )}

      {/* Essay Model Answer */}
      {isEssay && (essayEval?.modelAnswer || feedback.modelAnswerOutline) && (
        <div className="mt-4 p-4 rounded-xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-700">
          <div className="text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] mb-1.5">
            الإجابة النموذجية المقترحة (مستخلصة من المنهج — استرشادية)
          </div>
          <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line">
            {essayEval?.modelAnswer || feedback.modelAnswerOutline}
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
