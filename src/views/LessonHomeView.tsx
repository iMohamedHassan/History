import { ArrowRight, ChevronDown, ChevronUp, PlayCircle } from 'lucide-react';
import { useState } from 'react';
import type { LessonDetailResponse } from '../lib/api';
import { MASTERY_LABELS, QUESTION_TYPE_LABELS } from '../lib/labels';
import type { QuestionType } from '../../shared/types';

interface LessonHomeViewProps {
  data: LessonDetailResponse;
  onBack: () => void;
  onStartPractice: (lessonId: string, opts?: { topicId?: string; onlyUnanswered?: boolean }) => void;
}

export function LessonHomeView({ data, onBack, onStartPractice }: LessonHomeViewProps) {
  const [showTables, setShowTables] = useState(false);
  const { unit, lesson, stats } = data;

  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-300 hover:text-[#134e5e] dark:hover:text-[#7ac2d4]"
      >
        <ArrowRight className="w-4 h-4" />
        <span>العودة إلى المنهج</span>
      </button>

      {/* Practice-First Header */}
      <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
        <div className="space-y-3 max-w-3xl">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            الوحدة {unit.order}: {unit.title} · الدرس {lesson.order} · {lesson.sourcePages}
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white leading-snug">
            {lesson.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {lesson.summary}
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStartPractice(lesson.id)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white font-display font-bold text-sm sm:text-base transition-colors"
            >
              <PlayCircle className="w-5 h-5" />
              <span>ابدأ جلسة الأسئلة ({stats.totalQuestions})</span>
            </button>
            {stats.answeredUnique > 0 && stats.answeredUnique < stats.totalQuestions && (
              <button
                type="button"
                onClick={() => onStartPractice(lesson.id, { onlyUnanswered: true })}
                className="px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold"
              >
                متابعة غير المجاب عنه ({stats.totalQuestions - stats.answeredUnique})
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 shrink-0 min-w-[220px]">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
            <div className="text-xs text-slate-500 dark:text-slate-400">أجبت عنها</div>
            <div className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {stats.answeredUnique} / {stats.totalQuestions}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700">
            <div className="text-xs text-slate-500 dark:text-slate-400">الدقة</div>
            <div className="font-mono text-xl font-bold tabular-nums text-slate-900 dark:text-white mt-0.5">
              {stats.answeredUnique > 0 ? `${stats.accuracyPercent}%` : '—'}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700 col-span-2 text-xs text-slate-600 dark:text-slate-300">
            {stats.originalQuestions} سؤالاً أصلياً من الملف التكميلي · {stats.additionalQuestions} سؤالاً إضافياً
          </div>
        </div>
      </section>

      {/* Topic Map */}
      <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white mb-4">
          خريطة موضوعات الدرس وحالة الإتقان
        </h2>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {lesson.topics.map((topic) => (
            <div key={topic.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <h3 className="font-semibold text-base text-slate-900 dark:text-white">
                  {topic.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
                  {topic.learningOutcome}
                </p>
                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-2">
                  <span>{MASTERY_LABELS[topic.mastery.masteryLevel] ?? topic.mastery.masteryLevel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{topic.questionCount} أسئلة</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{topic.sourcePageRef}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onStartPractice(lesson.id, { topicId: topic.id })}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-medium text-[#134e5e] dark:text-[#7ac2d4] hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 whitespace-nowrap"
              >
                تدرّب على الموضوع
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Question Categories & Objectives */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
            أهداف التعلم الموجزة
          </h2>
          <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200 list-disc list-inside leading-relaxed">
            {lesson.objectives.map((obj, idx) => (
              <li key={idx}>{obj}</li>
            ))}
          </ul>
        </section>

        <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
            توزيع الأسئلة حسب النوع
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
            {Object.entries(stats.countsByType).map(([type, count]) => (
              <div key={type} className="py-2 flex items-center justify-between">
                <span className="text-slate-700 dark:text-slate-200">
                  {QUESTION_TYPE_LABELS[type as QuestionType] ?? type}
                </span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {count}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Collapsible Comparison Tables (Optional reference — NOT lecture-first) */}
      {lesson.comparisonTables && lesson.comparisonTables.length > 0 && (
        <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowTables((v) => !v)}
            className="w-full px-5 sm:px-6 py-4 flex items-center justify-between text-right font-display font-bold text-base text-slate-900 dark:text-white hover:bg-slate-50 dark:hover:bg-slate-800/40"
          >
            <span>جداول المقارنة والملخص المرجعي ({lesson.comparisonTables.length})</span>
            {showTables ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          </button>
          {showTables && (
            <div className="px-5 sm:px-6 pb-6 space-y-6 border-t border-slate-100 dark:border-slate-800 pt-4">
              {lesson.comparisonTables.map((tbl, idx) => (
                <div key={idx} className="space-y-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-white">
                      {tbl.title}
                    </h3>
                    <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                      {tbl.sourcePageRef}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm border-collapse">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700">
                          {tbl.headers.map((h, hi) => (
                            <th key={hi} className="text-right p-3 font-semibold text-slate-800 dark:text-slate-100">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {tbl.rows.map((row, ri) => (
                          <tr key={ri}>
                            {row.map((cell, ci) => (
                              <td key={ci} className="p-3 text-slate-700 dark:text-slate-200 leading-relaxed">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
