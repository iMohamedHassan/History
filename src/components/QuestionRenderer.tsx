import { ArrowDown, ArrowUp, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PublicQuestion } from '../../shared/types';
import { expectedBlankCount } from '../lib/labels';

export type StudentAnswerValue = string | boolean | string[] | Record<string, string>;

interface QuestionRendererProps {
  question: PublicQuestion;
  value: StudentAnswerValue | undefined;
  onChange: (val: StudentAnswerValue) => void;
  disabled?: boolean;
  onSubmitShortcut?: () => void;
}

export function QuestionRenderer({
  question,
  value,
  onChange,
  disabled = false,
  onSubmitShortcut,
}: QuestionRendererProps) {
  // Local ordering state for chronology questions
  const [orderItems, setOrderItems] = useState<string[]>(() => {
    if (Array.isArray(value) && value.length > 0) return value;
    return question.chronologyItems ?? [];
  });

  useEffect(() => {
    if (question.type === 'chronology') {
      const initial = Array.isArray(value) && value.length > 0 ? value : question.chronologyItems ?? [];
      setOrderItems(initial);
      if ((!Array.isArray(value) || value.length === 0) && initial.length > 0) {
        onChange(initial);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question.id]);

  const moveChronology = (idx: number, delta: number) => {
    if (disabled) return;
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= orderItems.length) return;
    const copy = [...orderItems];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setOrderItems(copy);
    onChange(copy);
  };

  // Source excerpt / document / table context
  const renderContext = () =>
    question.sourceContext ? (
      <div className="mb-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
        {question.sourceContext}
      </div>
    ) : null;

  // 1. Multiple Choice (including source/timeline/comparison variants with options)
  if (question.options && question.options.length > 0) {
    const selected = typeof value === 'string' ? value : '';
    return (
      <div>
        {renderContext()}
        <div className="grid grid-cols-1 gap-3" role="radiogroup" aria-label="خيارات الإجابة">
          {question.options.map((opt) => {
            const isSelected = selected === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={disabled}
                onClick={() => onChange(opt.id)}
                className={`w-full text-right flex items-center gap-3.5 px-4 py-3.5 rounded-xl border transition-colors ${
                  isSelected
                    ? 'border-[#134e5e] bg-[#e6f0f2] text-[#0e3d4a] dark:border-[#5eaec2] dark:bg-[#19353f] dark:text-white'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-[#141e22] dark:hover:border-slate-600 dark:text-slate-100'
                } ${disabled ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'}`}
              >
                <span
                  className={`w-7 h-7 rounded-full border text-sm font-bold flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'bg-[#134e5e] border-[#134e5e] text-white dark:bg-[#5eaec2] dark:border-[#5eaec2] dark:text-[#0d1417]'
                      : 'border-slate-300 text-slate-600 dark:border-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isSelected ? <Check className="w-4 h-4" /> : opt.id}
                </span>
                <span className="text-base leading-relaxed flex-1">{opt.text}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 2. True / False
  if (question.type === 'true_false') {
    const selected = typeof value === 'boolean' ? value : undefined;
    return (
      <div>
        {renderContext()}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" role="radiogroup" aria-label="صح أو خطأ">
          {[
            { val: true, label: 'صح' },
            { val: false, label: 'خطأ' },
          ].map((choice) => {
            const isSelected = selected === choice.val;
            return (
              <button
                key={String(choice.val)}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={disabled}
                onClick={() => onChange(choice.val)}
                className={`px-5 py-4 rounded-xl border text-center text-base font-semibold transition-colors ${
                  isSelected
                    ? 'border-[#134e5e] bg-[#e6f0f2] text-[#0e3d4a] dark:border-[#5eaec2] dark:bg-[#19353f] dark:text-white'
                    : 'border-slate-200 bg-white hover:border-slate-300 text-slate-800 dark:border-slate-700 dark:bg-[#141e22] dark:text-slate-100'
                } ${disabled ? 'cursor-not-allowed opacity-85' : 'cursor-pointer'}`}
              >
                {choice.label}
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  // 3. Fill in the Blank (single or multi-blank)
  if (question.type === 'fill_blank' || question.type === 'short_answer' || question.type === 'source_analysis' || question.type === 'timeline_reading' || question.type === 'comparison') {
    const blanks = question.type === 'fill_blank' ? expectedBlankCount(question.prompt) : 1;
    if (blanks > 1) {
      const arr = Array.isArray(value)
        ? value
        : Array.from({ length: blanks }, () => '');
      const padded = Array.from({ length: blanks }, (_, i) => arr[i] ?? '');
      return (
        <div>
          {renderContext()}
          <div className="space-y-3">
            {padded.map((part, idx) => (
              <div key={idx}>
                <label className="block text-sm font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                  الفراغ رقم {idx + 1}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  disabled={disabled}
                  value={part}
                  onChange={(e) => {
                    const next = [...padded];
                    next[idx] = e.target.value;
                    onChange(next);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && onSubmitShortcut && !disabled) onSubmitShortcut();
                  }}
                  placeholder={`اكتب إجابة الفراغ ${idx + 1}...`}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white text-base focus:border-[#134e5e] focus:ring-2 focus:ring-[#134e5e]/20 outline-none"
                />
              </div>
            ))}
            <p className="text-xs text-slate-500 dark:text-slate-400">
              يُقبَل التشكيل أو بدونه، والأرقام العربية أو الإنجليزية (مثل 1899 أو ١٨٩٩).
            </p>
          </div>
        </div>
      );
    }

    return (
      <div>
        {renderContext()}
        <input
          type="text"
          dir="rtl"
          disabled={disabled}
          value={typeof value === 'string' ? value : ''}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && onSubmitShortcut && !disabled) onSubmitShortcut();
          }}
          placeholder="اكتب إجابتك هنا بدقة..."
          className="w-full px-4 py-3.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white text-base focus:border-[#134e5e] focus:ring-2 focus:ring-[#134e5e]/20 outline-none"
        />
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          تُراعى الفروق الإملائية البسيطة مثل الهمزات والتشكيل والأرقام العربية/الإنجليزية دون قبول التواريخ أو الأسماء الخاطئة.
        </p>
      </div>
    );
  }

  // 4. Chronology ordering (accessible Up/Down buttons)
  if (question.type === 'chronology') {
    return (
      <div>
        {renderContext()}
        <p className="text-sm text-slate-600 dark:text-slate-300 mb-3">
          استخدم أزرار التحريك لترتيب الأحداث من الأقدم (1) إلى الأحدث ({orderItems.length}):
        </p>
        <div className="space-y-2.5">
          {orderItems.map((item, idx) => (
            <div
              key={`${item}-${idx}`}
              className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141e22]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#e6f0f2] dark:bg-[#1f343c] text-[#134e5e] dark:text-[#7ac2d4] font-mono text-sm font-bold flex items-center justify-center shrink-0 tabular-nums">
                  {idx + 1}
                </span>
                <span className="text-base text-slate-800 dark:text-slate-100">{item}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={disabled || idx === 0}
                  onClick={() => moveChronology(idx, -1)}
                  aria-label={`تحريك "${item}" لأعلى`}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={disabled || idx === orderItems.length - 1}
                  onClick={() => moveChronology(idx, 1)}
                  aria-label={`تحريك "${item}" لأسفل`}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-35"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 5. Matching / Cause & Effect
  if ((question.type === 'matching' || question.type === 'cause_effect') && question.matchingLeft && question.matchingRight) {
    const mapVal =
      typeof value === 'object' && value !== null && !Array.isArray(value)
        ? (value as Record<string, string>)
        : {};
    return (
      <div>
        {renderContext()}
        <div className="space-y-3">
          {question.matchingLeft.map((left) => (
            <div
              key={left.id}
              className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-4 items-center p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#141e22]"
            >
              <span className="text-sm sm:text-base font-medium text-slate-800 dark:text-slate-100">
                {left.prompt}
              </span>
              <select
                disabled={disabled}
                value={mapVal[left.id] ?? ''}
                onChange={(e) => {
                  onChange({
                    ...mapVal,
                    [left.id]: e.target.value,
                  });
                }}
                aria-label={`اختر المطابقة لـ ${left.prompt}`}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-slate-900 dark:text-white text-sm focus:border-[#134e5e] outline-none"
              >
                <option value="">اختر الإجابة المقابلة...</option>
                {question.matchingRight!.map((optText) => (
                  <option key={optText} value={optText}>
                    {optText}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 6. Essay / Analytical writing area
  return (
    <div>
      {renderContext()}
      <textarea
        dir="rtl"
        rows={6}
        disabled={disabled}
        value={typeof value === 'string' ? value : ''}
        onChange={(e) => onChange(e.target.value)}
        placeholder="اكتب إجابتك المقالية المنظمة هنا: ابدأ بالفكرة الرئيسية ثم اذكر الأسباب أو الأدلة التاريخية أو النتائج بوضوح..."
        className="w-full px-4 py-3.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white text-base leading-relaxed resize-y focus:border-[#134e5e] focus:ring-2 focus:ring-[#134e5e]/20 outline-none"
      />
      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
        بعد الإرسال ستحصل على نموذج مقترح ومعايير تقييم تكوينية (Rubric) استرشادية وليست درجة رسمية.
      </p>
    </div>
  );
}
