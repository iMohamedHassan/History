import {
  ArrowDown,
  ArrowLeft,
  Bookmark,
  BookOpenCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  Lightbulb,
  Play,
  Printer,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { SemesterId, SolvedQuestion } from '../../shared/types';
import { api, type EnrichedCurriculum } from '../lib/api';
import {
  DIFFICULTY_LABELS,
  QUESTION_TYPE_LABELS,
  SEMESTER_SHORT_LABELS,
  SOURCE_CLASSIFICATION_LABELS,
} from '../lib/labels';
import { formatArabicCount } from '../lib/visualTransforms';

interface SolvedQuestionsViewProps {
  curriculum: EnrichedCurriculum;
  initialSemesterId?: '' | SemesterId;
  initialUnitId?: string;
  initialLessonId?: string;
  onStartLessonPractice: (lessonId: string, label: string) => void;
  onOpenLesson: (lessonId: string) => void;
}

interface LessonGroup {
  lessonId: string;
  lessonOrder: number;
  lessonTitle: string;
  questions: SolvedQuestion[];
}

interface UnitGroup {
  unitId: string;
  unitOrder: number;
  unitTitle: string;
  semesterId: SemesterId;
  semesterTitle: string;
  lessons: LessonGroup[];
  totalQuestions: number;
}

function SolvedQuestionCard({
  question,
  indexInLesson,
  globalShowAnswers,
  onToggleBookmark,
}: {
  question: SolvedQuestion;
  indexInLesson: number;
  globalShowAnswers: boolean;
  onToggleBookmark: (questionId: string) => void;
}) {
  const [localRevealed, setLocalRevealed] = useState(false);
  const [showOptionBreakdown, setShowOptionBreakdown] = useState(false);

  const showAnswer = globalShowAnswers || localRevealed;
  const isChoiceQuestion =
    (question.type === 'mcq' ||
      question.type === 'source_analysis' ||
      question.type === 'timeline_reading') &&
    question.options &&
    question.options.length > 0;

  const isTrueFalse = question.type === 'true_false';
  const isChronology = question.type === 'chronology';
  const isMatching = question.type === 'matching' || question.type === 'cause_effect';
  const isFillOrShort = question.type === 'fill_blank' || question.type === 'short_answer';
  const isEssay = question.type === 'essay' || question.type === 'comparison';

  const tfCorrect = question.correctAnswer === true ? true : question.correctAnswer === false ? false : null;

  const chronologyAnswerList = Array.isArray(question.correctAnswer)
    ? question.correctAnswer
    : question.chronologyItems ?? [];

  const fillAnswerList = Array.isArray(question.correctAnswer)
    ? question.correctAnswer
    : typeof question.correctAnswer === 'string' && question.correctAnswer.trim()
      ? [question.correctAnswer]
      : [];

  const matchingAnswerMap =
    question.correctAnswer && typeof question.correctAnswer === 'object' && !Array.isArray(question.correctAnswer)
      ? (question.correctAnswer as Record<string, string>)
      : {};

  return (
    <article className="print-avoid-break bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
      {/* Exam Card Header */}
      <div className="px-4 sm:px-6 py-3 bg-[#f6f9fa] dark:bg-[#0f181c] border-b border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-slate-600 dark:text-slate-300">
          <span className="font-mono font-bold text-white bg-[#134e5e] px-2 py-0.5 rounded-md tabular-nums">
            س {indexInLesson}
          </span>
          <span className="font-semibold text-[#134e5e] dark:text-[#7ac2d4]">
            {QUESTION_TYPE_LABELS[question.type]}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span>{DIFFICULTY_LABELS[question.difficulty]}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span className="text-[#964f1d] dark:text-[#e59862] font-medium">
            {SOURCE_CLASSIFICATION_LABELS[question.sourceClassification]}
          </span>
          {question.sourcePageRef && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
              <span className="font-mono text-slate-500 dark:text-slate-400">{question.sourcePageRef}</span>
            </>
          )}
        </div>

        <div className="no-print flex items-center gap-1.5">
          {!globalShowAnswers && (
            <button
              type="button"
              onClick={() => setLocalRevealed((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#134e5e]/35 dark:border-[#5eaec2]/40 text-[#134e5e] dark:text-[#7ac2d4] hover:bg-[#e6f0f2] dark:hover:bg-[#1a2f37] font-semibold transition-colors"
            >
              {localRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{localRevealed ? 'إخفاء الإجابة' : 'اكشف الإجابة'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onToggleBookmark(question.id)}
            aria-label={question.bookmarked ? 'إزالة من المحفوظات' : 'حفظ السؤال'}
            className={`p-1.5 rounded-lg border transition-colors ${
              question.bookmarked
                ? 'bg-amber-100 text-amber-900 border-amber-200 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-800'
                : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" fill={question.bookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>

      {/* Question Body */}
      <div className="p-4 sm:p-6 space-y-4">
        {question.sourceContext && (
          <blockquote className="p-3.5 rounded-r-sm rounded-l-xl bg-[#fdf8f3] dark:bg-[#1f1914] border-r-3 border-[#b5652b] text-sm leading-7 text-slate-800 dark:text-slate-200">
            <div className="text-[11px] font-bold text-[#964f1d] dark:text-[#e59862] mb-1 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" />
              <span>نص أو وثيقة تاريخية</span>
            </div>
            {question.sourceContext}
          </blockquote>
        )}

        <h3 className="font-display font-bold text-base sm:text-[17px] text-slate-900 dark:text-white leading-8">
          {question.prompt}
        </h3>

        {/* MCQ / Source Analysis / Timeline Reading Exam Choices */}
        {isChoiceQuestion && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {question.options!.map((opt) => {
              const highlighted = showAnswer && opt.isCorrect;
              return (
                <div
                  key={opt.id}
                  className={`flex items-start gap-3 p-3.5 rounded-xl border-2 transition-colors ${
                    highlighted
                      ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500 dark:border-emerald-500/80 shadow-xs'
                      : 'bg-slate-50/70 dark:bg-[#0d1417] border-slate-200/90 dark:border-slate-800'
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full border font-display font-bold text-sm flex items-center justify-center shrink-0 mt-0.5 ${
                      highlighted
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'bg-white dark:bg-[#141e22] border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {opt.id}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div
                      className={`text-sm sm:text-[15px] leading-7 ${
                        highlighted
                          ? 'font-bold text-emerald-950 dark:text-emerald-100'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {opt.text}
                    </div>
                    {highlighted && (
                      <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>الإجابة الصحيحة</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* True / False Exam Choices */}
        {isTrueFalse && (
          <div className="grid grid-cols-2 gap-3 max-w-md">
            {[
              { value: true, label: 'صح' },
              { value: false, label: 'خطأ' },
            ].map((choice) => {
              const highlighted = showAnswer && tfCorrect === choice.value;
              return (
                <div
                  key={choice.label}
                  className={`flex items-center justify-between gap-2 px-4 py-3 rounded-xl border-2 ${
                    highlighted
                      ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-500 text-emerald-950 dark:text-emerald-100 font-bold'
                      : 'bg-slate-50/70 dark:bg-[#0d1417] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="text-sm sm:text-base">{choice.label}</span>
                  {highlighted && <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 dark:text-emerald-400 shrink-0" />}
                </div>
              );
            })}
          </div>
        )}

        {/* Fill in the Blank / Short Answer */}
        {isFillOrShort && showAnswer && (
          <div className="p-3.5 sm:p-4 rounded-xl bg-emerald-50/85 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800/80 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
              <CheckCircle2 className="w-4 h-4" />
              <span>الإجابة الصحيحة</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {fillAnswerList.map((ans, i) => (
                <span
                  key={i}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-[#0f1916] border border-emerald-300 dark:border-emerald-700 text-sm font-bold text-emerald-950 dark:text-emerald-100"
                >
                  {fillAnswerList.length > 1 && (
                    <span className="font-mono text-xs text-emerald-600 dark:text-emerald-400">
                      ({i + 1})
                    </span>
                  )}
                  <span>{ans}</span>
                </span>
              ))}
            </div>
            {question.acceptedAnswers && question.acceptedAnswers.length > 0 && (
              <p className="text-xs text-emerald-900/80 dark:text-emerald-200/80">
                صيغ بديلة مقبولة: {question.acceptedAnswers.join(' · ')}
              </p>
            )}
          </div>
        )}

        {/* Chronology Sequence Flowchart */}
        {isChronology && (
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {showAnswer ? 'الترتيب الزمني الصحيح (من الأقدم إلى الأحدث):' : 'الأحداث المطلوب ترتيبها زمنياً:'}
            </div>
            {showAnswer ? (
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
                {chronologyAnswerList.map((ev, i) => (
                  <div key={i} className="flex flex-col sm:flex-row sm:items-center gap-2">
                    <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-400/80 dark:border-emerald-700">
                      <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                        {i + 1}
                      </span>
                      <span className="text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                        {ev}
                      </span>
                    </div>
                    {i < chronologyAnswerList.length - 1 && (
                      <div className="flex items-center justify-center text-emerald-600 dark:text-emerald-400" aria-hidden="true">
                        <ArrowDown className="w-4 h-4 sm:hidden" />
                        <ArrowLeft className="w-4 h-4 hidden sm:block" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {(question.chronologyItems ?? chronologyAnswerList).map((ev, i) => (
                  <span
                    key={i}
                    className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-[#0d1417] border border-slate-200 dark:border-slate-700 text-sm text-slate-700 dark:text-slate-300"
                  >
                    {ev}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Matching / Cause & Effect Pairs */}
        {isMatching && question.matchingPairs && question.matchingPairs.length > 0 && (
          <div className="space-y-2.5">
            {question.matchingPairs.map((pair, i) => {
              const target = matchingAnswerMap[pair.id] ?? pair.match;
              return (
                <div
                  key={pair.id}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-2"
                >
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-[#0d1417] border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-100">
                    <span className="font-mono text-xs text-slate-400 ml-2">{i + 1}.</span>
                    {pair.prompt}
                  </div>
                  <div className="flex items-center justify-center text-emerald-600 dark:text-emerald-400" aria-hidden="true">
                    <ArrowDown className="w-4 h-4 sm:hidden" />
                    <ArrowLeft className="w-4 h-4 hidden sm:block" />
                  </div>
                  {showAnswer ? (
                    <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-400/70 dark:border-emerald-700 text-sm font-semibold text-emerald-950 dark:text-emerald-100">
                      {target}
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-400 text-center">
                      ؟
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Essay / Comparison Model Answer + Rubric */}
        {isEssay && showAnswer && (
          <div className="space-y-3">
            {(question.modelAnswerOutline || (typeof question.correctAnswer === 'string' && question.correctAnswer)) && (
              <div className="p-4 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 space-y-1.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>نموذج الإجابة المقالية الاسترشادي</span>
                </div>
                <p className="text-sm leading-8 text-emerald-950 dark:text-emerald-100 whitespace-pre-line">
                  {question.modelAnswerOutline || String(question.correctAnswer)}
                </p>
              </div>
            )}

            {question.rubric && question.rubric.length > 0 && (
              <div className="p-4 rounded-xl bg-[#f4f8f9] dark:bg-[#0f191d] border border-[#cde0e5] dark:border-[#243f4a] space-y-2">
                <div className="text-xs font-bold text-[#134e5e] dark:text-[#7ac2d4]">
                  عناصر التصحيح الأساسية التي يحصل عليها الطالب:
                </div>
                <ul className="space-y-1.5">
                  {question.rubric.map((r) => (
                    <li
                      key={r.id}
                      className="flex items-start justify-between gap-3 text-sm text-slate-800 dark:text-slate-200"
                    >
                      <span className="leading-6">
                        <strong className="text-slate-900 dark:text-white">{r.label}:</strong> {r.description}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#134e5e] dark:text-[#7ac2d4] shrink-0 tabular-nums">
                        {r.points} {r.points === 1 ? 'درجة' : 'درجات'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Explanation Panel (Always shown when showAnswer is true) */}
        {showAnswer && (question.explanation || question.conceptNote || question.reinforcementNote) && (
          <div className="p-4 rounded-xl bg-[#f4f8f9] dark:bg-[#0f191d] border-r-3 border-[#134e5e] dark:border-[#5eaec2] space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#134e5e] dark:text-[#7ac2d4]">
              <Lightbulb className="w-4 h-4" />
              <span>الشرح والتفسير</span>
            </div>
            {question.explanation && (
              <p className="text-sm sm:text-[15px] leading-7 text-slate-800 dark:text-slate-200">
                {question.explanation}
              </p>
            )}
            {question.conceptNote && (
              <p className="text-xs sm:text-sm leading-6 text-slate-600 dark:text-slate-300">
                <strong className="text-[#134e5e] dark:text-[#7ac2d4]">الربط المنهجي: </strong>
                {question.conceptNote}
              </p>
            )}
            {question.reinforcementNote && (
              <p className="text-xs sm:text-sm leading-6 text-[#964f1d] dark:text-[#e59862]">
                <strong>خلاصة سريعة: </strong>
                {question.reinforcementNote}
              </p>
            )}
          </div>
        )}

        {/* Expandable Per-Option Breakdown for MCQ */}
        {showAnswer && isChoiceQuestion && question.optionExplanations && question.optionExplanations.length > 0 && (
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowOptionBreakdown((v) => !v)}
              className="no-print inline-flex items-center gap-1.5 text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] hover:underline"
            >
              {showOptionBreakdown ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              <span>{showOptionBreakdown ? 'إخفاء تفسير باقي الاختيارات' : 'عرض تفسير كل اختيار ولماذا أُستبعد الباقي'}</span>
            </button>

            {showOptionBreakdown && (
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
                {question.optionExplanations.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 rounded-xl border text-xs leading-6 ${
                      item.isCorrect
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/25 border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-100'
                        : 'bg-slate-50 dark:bg-[#0d1417] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="font-bold mb-0.5">
                      الاختيار ({item.id}) {item.isCorrect ? '— صحيح' : '— غير صحيح'}
                    </div>
                    <p>{item.explanation}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

export function SolvedQuestionsView({
  curriculum,
  initialSemesterId = '',
  initialUnitId = '',
  initialLessonId = '',
  onStartLessonPractice,
  onOpenLesson,
}: SolvedQuestionsViewProps) {
  const [semesterId, setSemesterId] = useState<'' | SemesterId>(initialSemesterId);
  const [unitId, setUnitId] = useState(initialUnitId);
  const [lessonId, setLessonId] = useState(initialLessonId);
  const [topicId, setTopicId] = useState('');
  const [type, setType] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [source, setSource] = useState('');
  const [search, setSearch] = useState('');

  const [showAllAnswers, setShowAllAnswers] = useState(true);
  const [questions, setQuestions] = useState<SolvedQuestion[]>([]);
  const [countsByLesson, setCountsByLesson] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSemesterId(initialSemesterId);
    setUnitId(initialUnitId);
    setLessonId(initialLessonId);
    setTopicId('');
  }, [initialSemesterId, initialUnitId, initialLessonId]);

  const unitsForSemester = semesterId
    ? curriculum.units.filter((u) => u.semesterId === semesterId)
    : curriculum.units;

  const lessonsForUnit = unitId
    ? unitsForSemester.find((u) => u.id === unitId)?.lessons ?? []
    : unitsForSemester.flatMap((u) => u.lessons);

  const topicsForLesson = lessonId
    ? lessonsForUnit.find((l) => l.id === lessonId)?.topics ?? []
    : [];

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getSolvedQuestions({
          semesterId: semesterId || undefined,
          unitId: unitId || undefined,
          lessonId: lessonId || undefined,
          topicId: topicId || undefined,
          type: type || undefined,
          difficulty: difficulty || undefined,
          source: source || undefined,
          search: search.trim() || undefined,
        });
        if (active) {
          setQuestions(res.questions);
          setTotal(res.total);
          setCountsByLesson(res.countsByLesson);
        }
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'تعذر تحميل الأسئلة المحلولة.');
      } finally {
        if (active) setLoading(false);
      }
    };
    const timer = setTimeout(load, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [semesterId, unitId, lessonId, topicId, type, difficulty, source, search]);

  const groupedUnits = useMemo<UnitGroup[]>(() => {
    const unitMap = new Map<string, UnitGroup>();
    const lessonMap = new Map<string, LessonGroup>();

    for (const q of questions) {
      let ug = unitMap.get(q.unitId);
      if (!ug) {
        ug = {
          unitId: q.unitId,
          unitOrder: q.unitOrder,
          unitTitle: q.unitTitle,
          semesterId: q.semesterId,
          semesterTitle: q.semesterTitle,
          lessons: [],
          totalQuestions: 0,
        };
        unitMap.set(q.unitId, ug);
      }
      ug.totalQuestions += 1;

      let lg = lessonMap.get(q.lessonId);
      if (!lg) {
        lg = {
          lessonId: q.lessonId,
          lessonOrder: q.lessonOrder,
          lessonTitle: q.lessonTitle,
          questions: [],
        };
        lessonMap.set(q.lessonId, lg);
        ug.lessons.push(lg);
      }
      lg.questions.push(q);
    }

    return Array.from(unitMap.values());
  }, [questions]);

  const handleToggleBookmark = async (questionId: string) => {
    try {
      const res = await api.toggleBookmark(questionId);
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, bookmarked: res.bookmarked } : q))
      );
    } catch {
      // Ignore transient UI toggle failure
    }
  };

  const resetFilters = () => {
    setSemesterId('');
    setUnitId('');
    setLessonId('');
    setTopicId('');
    setType('');
    setDifficulty('');
    setSource('');
    setSearch('');
  };

  const hasFilters = Boolean(semesterId || unitId || lessonId || topicId || type || difficulty || source || search);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <header className="bg-gradient-to-l from-[#134e5e] to-[#1a6275] dark:from-[#163842] dark:to-[#134e5e] text-white rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div className="space-y-2 max-w-3xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f3c49a]">
            <BookOpenCheck className="w-4 h-4" />
            <span>دليل المراجعة والامتحانات المحلولة</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl leading-snug">
            جميع الأسئلة محلولة ومشروحة حسب الوحدة والدرس
          </h1>
          <p className="text-sm sm:text-[15px] text-white/85 leading-7">
            تصفح كل أسئلة المنهج بصيغة ورقة الامتحان مع تحديد الإجابة الصحيحة مسبقاً وشرح كامل لكل سؤال وتفسير الاختيارات — مثالي للمراجعة السريعة قبل الاختبار.
          </p>
        </div>

        <div className="no-print flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowAllAnswers((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#134e5e] hover:bg-slate-100 text-sm font-bold transition-colors whitespace-nowrap"
          >
            {showAllAnswers ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            <span>{showAllAnswers ? 'إخفاء الإجابات لاختبار نفسي' : 'إظهار جميع الإجابات والشرح'}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-white/35 text-white hover:bg-white/10 text-sm font-semibold transition-colors whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة</span>
          </button>
        </div>
      </header>

      {/* Semester Quick Selector & Filter Panel */}
      <section className="no-print bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3">
          <div className="grid grid-cols-3 sm:inline-flex w-full sm:w-auto items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#0d1417] border border-slate-200 dark:border-slate-800">
            {[
              { id: '' as const, label: 'كلا الفصلين', mobileLabel: 'الكل' },
              { id: 'sem1' as const, label: 'الفصل الدراسي الأول', mobileLabel: 'الفصل 1' },
              { id: 'sem2' as const, label: 'الفصل الدراسي الثاني', mobileLabel: 'الفصل 2' },
            ].map((tab) => {
              const active = semesterId === tab.id;
              return (
                <button
                  key={tab.id || 'all'}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setSemesterId(tab.id);
                    setUnitId('');
                    setLessonId('');
                    setTopicId('');
                  }}
                  className={`px-2.5 sm:px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-white dark:bg-[#1a2b32] text-[#134e5e] dark:text-[#7ac2d4] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span className="sm:hidden">{tab.mobileLabel}</span>
                  <span className="hidden sm:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300">
            <span>
              المعروض:{' '}
              <strong className="font-mono tabular-nums text-[#134e5e] dark:text-[#7ac2d4] text-sm">
                {total}
              </strong>{' '}
              سؤالاً محلولاً
            </span>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-[#964f1d] dark:text-[#e59862] font-semibold hover:underline"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة ضبط</span>
              </button>
            )}
          </div>
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث داخل الأسئلة أو الشرح (مثلاً: نهر النيل، الهكسوس، دستور 2014، معاهدة لندن)..."
            className="w-full pr-10 pl-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-sm text-slate-900 dark:text-white outline-none focus:border-[#134e5e]"
          />
        </div>

        {/* Hierarchical Unit / Lesson / Topic + Meta Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-sm">
          <select
            aria-label="الوحدة"
            value={unitId}
            onChange={(e) => {
              setUnitId(e.target.value);
              setLessonId('');
              setTopicId('');
            }}
            className="pr-3 pl-8 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white truncate"
          >
            <option value="">كل الوحدات</option>
            {unitsForSemester.map((u) => (
              <option key={u.id} value={u.id}>
                {!semesterId ? `${SEMESTER_SHORT_LABELS[u.semesterId]} · ` : ''}الوحدة {u.order}: {u.title}
              </option>
            ))}
          </select>

          <select
            aria-label="الدرس"
            value={lessonId}
            onChange={(e) => {
              setLessonId(e.target.value);
              setTopicId('');
            }}
            className="pr-3 pl-8 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white truncate"
          >
            <option value="">كل الدروس</option>
            {lessonsForUnit.map((l) => {
              const cnt = countsByLesson[l.id] ?? l.questionCount;
              return (
                <option key={l.id} value={l.id}>
                  الدرس {l.order}: {l.title} ({cnt})
                </option>
              );
            })}
          </select>

          <select
            aria-label="الموضوع"
            value={topicId}
            disabled={!lessonId}
            onChange={(e) => setTopicId(e.target.value)}
            className="pr-3 pl-8 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white disabled:opacity-50 truncate"
          >
            <option value="">{lessonId ? 'كل موضوعات الدرس' : 'اختر درساً لتصفية الموضوع'}</option>
            {topicsForLesson.map((tp) => (
              <option key={tp.id} value={tp.id}>
                {tp.title}
              </option>
            ))}
          </select>

          <select
            aria-label="نوع السؤال"
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="pr-3 pl-8 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white truncate"
          >
            <option value="">كل أنواع الأسئلة</option>
            {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="مستوى الصعوبة"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="pr-3 pl-8 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white truncate"
          >
            <option value="">كل المستويات</option>
            {Object.entries(DIFFICULTY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>

          <select
            aria-label="المصدر"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            className="pr-3 pl-8 py-2.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-slate-900 dark:text-white truncate"
          >
            <option value="">كل المصادر</option>
            <option value="original">الملف التكميلي الأصلي (ف1)</option>
            <option value="official_textbook">كتاب الطالب الرسمي (ف2)</option>
            <option value="assessment">كتاب الأداءات والتقييمات (ف1)</option>
            <option value="additional">أسئلة إضافية مستخلصة</option>
          </select>
        </div>
      </section>

      {error && (
        <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Hierarchical Unit -> Lesson -> Solved Exam Cards */}
      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className="h-44 rounded-2xl bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : groupedUnits.length === 0 ? (
        <div className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            لا توجد أسئلة مطابقة للتصفية الحالية.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="px-4 py-2 rounded-lg bg-[#134e5e] text-white text-sm font-semibold"
          >
            عرض جميع الأسئلة المحلولة
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {groupedUnits.map((unitGroup) => (
            <section key={unitGroup.unitId} className="space-y-6">
              {/* Unit Heading Divider */}
              <div className="flex flex-wrap items-end justify-between gap-2 pb-3 border-b-2 border-[#134e5e]/25 dark:border-[#5eaec2]/30">
                <div className="space-y-1">
                  <div className="text-xs font-bold text-[#b5652b] dark:text-[#e59862]">
                    {unitGroup.semesterTitle} · الوحدة {unitGroup.unitOrder}
                  </div>
                  <h2 className="text-xl sm:text-2xl font-display font-bold text-slate-900 dark:text-white">
                    {unitGroup.unitTitle}
                  </h2>
                </div>
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {formatArabicCount(
                    unitGroup.totalQuestions,
                    'سؤال واحد محلول',
                    'سؤالان محلولان',
                    'أسئلة محلولة',
                    'سؤالاً محلولاً'
                  )}
                </span>
              </div>

              {/* Lessons inside Unit */}
              <div className="space-y-8">
                {unitGroup.lessons.map((lessonGroup) => (
                  <div key={lessonGroup.lessonId} className="space-y-4">
                    {/* Lesson Sub-Header */}
                    <div className="bg-[#f0f6f8] dark:bg-[#122026] border border-[#cfe0e5] dark:border-[#233d47] rounded-xl px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="text-xs font-bold text-[#134e5e] dark:text-[#7ac2d4]">
                          الدرس {lessonGroup.lessonOrder}
                        </div>
                        <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                          {lessonGroup.lessonTitle}
                        </h3>
                      </div>

                      <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
                        <span className="text-xs font-mono font-bold text-slate-600 dark:text-slate-300 ml-1 tabular-nums">
                          {lessonGroup.questions.length} سؤالاً
                        </span>
                        <button
                          type="button"
                          onClick={() => onOpenLesson(lessonGroup.lessonId)}
                          className="px-3 py-1.5 rounded-lg border border-[#134e5e]/35 dark:border-[#5eaec2]/40 bg-white dark:bg-[#0f191d] text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] hover:bg-[#e6f0f2] dark:hover:bg-[#1a2f37] whitespace-nowrap"
                        >
                          شرح الدرس
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartLessonPractice(lessonGroup.lessonId, lessonGroup.lessonTitle)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs font-semibold whitespace-nowrap"
                        >
                          <Play className="w-3 h-3" />
                          <span>تدرّب تفاعلياً</span>
                        </button>
                      </div>
                    </div>

                    {/* Solved Exam Cards */}
                    <div className="space-y-4">
                      {lessonGroup.questions.map((q, idx) => (
                        <SolvedQuestionCard
                          key={q.id}
                          question={q}
                          indexInLesson={idx + 1}
                          globalShowAnswers={showAllAnswers}
                          onToggleBookmark={handleToggleBookmark}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
