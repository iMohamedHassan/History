import { ArrowLeft, BookOpen, ClipboardCheck, RotateCcw, Target } from 'lucide-react';
import type { DashboardSummary } from '../../shared/types';
import { formatDateAr, MASTERY_LABELS } from '../lib/labels';

interface DashboardViewProps {
  summary: DashboardSummary;
  onRecommendedAction: () => void;
  onOpenCurriculum: () => void;
  onOpenLesson: (lessonId: string) => void;
  onStartLessonPractice: (lessonId: string) => void;
  onOpenMistakes: () => void;
  onOpenExams: () => void;
  onOpenAdminSources: () => void;
}

export function DashboardView({
  summary,
  onRecommendedAction,
  onOpenCurriculum,
  onOpenLesson,
  onStartLessonPractice,
  onOpenMistakes,
  onOpenExams,
  onOpenAdminSources,
}: DashboardViewProps) {
  const coveragePercent =
    summary.totalQuestions > 0
      ? Math.round((summary.answeredUniqueCount / summary.totalQuestions) * 100)
      : 0;

  return (
    <div className="space-y-8">
      {/* Above-the-fold Question-First Hero */}
      <section className="rounded-2xl bg-[#134e5e] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl space-y-3">
          <p className="text-xs sm:text-sm text-[#c7e0e6]">
            البكالوريا المصرية · الصف الثاني الثانوي · الفصل الدراسي الأول · <span dir="ltr" className="bidi-isolate inline-block">2026–2027</span>
          </p>
          <h1 className="font-display font-bold text-2xl sm:text-4xl leading-tight">
            {summary.recommendedNext.title}
          </h1>
          <p className="text-sm sm:text-base text-[#dfeff2] leading-relaxed">
            {summary.recommendedNext.description}
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onRecommendedAction}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-[#0e3d4a] hover:bg-[#e6f0f2] font-display font-bold text-sm sm:text-base transition-colors"
            >
              <span>متابعة التعلم</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onOpenExams}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-white/30 text-white hover:bg-white/10 text-sm font-semibold transition-colors"
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>ابدأ اختباراً</span>
            </button>
          </div>
        </div>

        {/* Crisp numeric snapshot */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 shrink-0 min-w-[240px]">
          <div className="rounded-xl bg-white/10 p-4 border border-white/15">
            <div className="text-xs text-[#cde4e9]">إجاباتك المميزة</div>
            <div className="font-mono text-2xl font-bold tabular-nums mt-1">
              {summary.answeredUniqueCount}
              <span className="text-sm font-sans font-normal text-[#cde4e9]"> من {summary.totalQuestions}</span>
            </div>
          </div>
          <div className="rounded-xl bg-white/10 p-4 border border-white/15">
            <div className="text-xs text-[#cde4e9]">الدقة الفعلية</div>
            <div className="font-mono text-2xl font-bold tabular-nums mt-1">
              {summary.totalAttemptsCount > 0 ? `${summary.overallAccuracyPercent}%` : '—'}
            </div>
          </div>
          <div className="rounded-xl bg-white/10 p-4 border border-white/15">
            <div className="text-xs text-[#cde4e9]">الدروس المُتقنة</div>
            <div className="font-mono text-2xl font-bold tabular-nums mt-1">
              {summary.masteredLessonsCount}
              <span className="text-sm font-sans font-normal text-[#cde4e9]"> من {summary.totalLessonsCount}</span>
            </div>
          </div>
          <div className="rounded-xl bg-white/10 p-4 border border-white/15">
            <div className="text-xs text-[#cde4e9]">أخطاء للمراجعة</div>
            <div className="font-mono text-2xl font-bold tabular-nums mt-1">
              {summary.mistakesOpenCount}
            </div>
          </div>
        </div>
      </section>

      {/* Honest Data-Source Banner (No fake claim of MOE book ingestion) */}
      <section className="rounded-xl bg-amber-50/80 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/60 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
        <p className="text-amber-950 dark:text-amber-100 leading-relaxed">
          المحتوى النشط حالياً مبني على الملف التكميلي المرفق ({summary.totalOriginalQuestions} سؤالاً أصلياً + {summary.totalAdditionalQuestions} سؤالاً إضافياً مستخلصاً). كتاب الطالب الرسمي (127 ص) وكتاب التقييمات (88 ص) بانتظار الرفع لاستكمال المطابقة الرسمية.
        </p>
        <button
          type="button"
          onClick={onOpenAdminSources}
          className="text-xs sm:text-sm font-semibold text-[#964f1d] dark:text-[#e59862] hover:underline whitespace-nowrap shrink-0"
        >
          عرض سجل المصادر
        </button>
      </section>

      {/* Progress overview strip */}
      <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#134e5e] dark:text-[#7ac2d4]" />
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              الوحدات الدراسية الثلاث
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenCurriculum}
            className="text-sm font-semibold text-[#134e5e] dark:text-[#7ac2d4] hover:underline"
          >
            استعراض المنهج الكامل
          </button>
        </div>

        <div className="mb-5">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 mb-1.5">
            <span>التغطية الإجمالية لبنك الأسئلة</span>
            <span className="font-mono tabular-nums">{coveragePercent}%</span>
          </div>
          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#134e5e] dark:bg-[#5eaec2] transition-all duration-300"
              style={{ width: `${coveragePercent}%` }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {summary.units.map((u) => {
            const pct =
              u.totalQuestions > 0 ? Math.round((u.answeredQuestions / u.totalQuestions) * 100) : 0;
            return (
              <div
                key={u.id}
                className="rounded-xl border border-slate-200 dark:border-slate-700/80 p-4 flex flex-col justify-between gap-4 hover:border-[#134e5e]/50 transition-colors"
              >
                <div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    الوحدة {u.order} · {u.totalLessons} دروس
                  </div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white leading-snug">
                    {u.title}
                  </h3>
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                    <span>
                      <span className="font-mono tabular-nums">{u.answeredQuestions}</span> من{' '}
                      <span className="font-mono tabular-nums">{u.totalQuestions}</span> سؤال
                    </span>
                    <span>
                      {u.answeredQuestions > 0 ? (
                        <>
                          دقة <span className="font-mono tabular-nums">{u.accuracyPercent}%</span>
                        </>
                      ) : (
                        'لم تبدأ'
                      )}
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#b5652b] dark:bg-[#e59862]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Two-Column Action Row: Active Lessons / Weak Topics + Recent Sessions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-[#b5652b] dark:text-[#e59862]" />
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                {summary.weakTopics.length > 0 ? 'موضوعات تحتاج إلى تركيز' : 'دروس قيد التقدم'}
              </h2>
            </div>
            {summary.mistakesOpenCount > 0 && (
              <button
                type="button"
                onClick={onOpenMistakes}
                className="text-xs font-semibold text-[#b5652b] dark:text-[#e59862] hover:underline"
              >
                فتح دفتر الأخطاء ({summary.mistakesOpenCount})
              </button>
            )}
          </div>

          {summary.weakTopics.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.weakTopics.map((wt) => (
                <li key={wt.topicId} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-slate-900 dark:text-white truncate">
                      {wt.topicTitle}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {wt.lessonTitle} · دقة <span className="font-mono tabular-nums">{wt.accuracyPercent}%</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartLessonPractice(wt.lessonId)}
                    className="text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] hover:underline shrink-0"
                  >
                    تدريب
                  </button>
                </li>
              ))}
            </ul>
          ) : summary.lessonsInProgress.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.lessonsInProgress.map((lp) => (
                <li key={lp.lessonId} className="py-3 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onOpenLesson(lp.lessonId)}
                    className="text-right min-w-0 flex-1 hover:text-[#134e5e] dark:hover:text-[#7ac2d4]"
                  >
                    <div className="font-medium text-sm text-slate-900 dark:text-white truncate">{lp.title}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono tabular-nums">{lp.answered}/{lp.total}</span> · {MASTERY_LABELS[lp.masteryState] ?? lp.masteryState}
                    </div>
                  </button>
                  <span className="font-mono text-sm font-semibold tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                    {lp.accuracyPercent}%
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="py-6 text-sm text-slate-600 dark:text-slate-400 space-y-2">
              <p>لم تسجل محاولات بعد. ابدأ بالدرس الأول لتظهر هنا نقاط قوتك والموضوعات التي تحتاج إلى مراجعة.</p>
              <p className="text-xs text-slate-500">
                تذكير: هذا الحساب تجريبي محلي لحفظ تقدمك أثناء الجلسة دون عرض أي أرقام مصطنعة أو رصيد مكافآت وهمي.
              </p>
            </div>
          )}
        </section>

        <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4">
            <RotateCcw className="w-5 h-5 text-[#134e5e] dark:text-[#7ac2d4]" />
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              أحدث الجلسات والاختبارات
            </h2>
          </div>

          {summary.recentSessions.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {summary.recentSessions.map((s) => (
                <li key={s.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="font-medium text-sm text-slate-900 dark:text-white truncate">
                      {s.label}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {s.kind === 'exam' ? 'اختبار' : 'تدريب'} · {formatDateAr(s.date)}
                    </div>
                  </div>
                  <span className="font-sans text-xs sm:text-sm tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                    {s.answeredCount} من {s.totalCount}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <div className="py-6 text-sm text-slate-600 dark:text-slate-400">
              ستظهر جلسات التدريب والاختبارات المكتملة هنا فور بدئك بالتعلم.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
