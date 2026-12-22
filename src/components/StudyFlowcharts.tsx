import {
  ArrowDown,
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Eye,
  EyeOff,
  GitBranch,
  LayoutGrid,
  Lightbulb,
  MapPin,
  Table2,
  User,
  Users,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type {
  LessonComparisonTable,
  TopicCauseEffect,
  TopicContentSection,
  TopicDateEvent,
  TopicDefinition,
  TopicFigure,
  TopicPlace,
} from '../../shared/types';
import {
  classifySectionPattern,
  extractInlineChain,
  formatArabicCount,
  splitBranchText,
  type InlineArrowChain,
} from '../lib/visualTransforms';
import { ScrollReveal } from './ScrollReveal';

export { splitBranchText };

/**
 * Renders an extracted RTL arrow sequence (A ← B ← C) as connected visual nodes.
 */
function InlineChainDiagram({ chain }: { chain: InlineArrowChain }) {
  return (
    <div className="rounded-xl bg-[#f4f8f9] dark:bg-[#0f191d] border border-[#cde0e5] dark:border-[#243f4a] p-4 space-y-3">
      {chain.prefix && (
        <div className="flex items-center gap-2 text-xs font-bold text-[#134e5e] dark:text-[#7ac2d4]">
          <GitBranch className="w-3.5 h-3.5 shrink-0" />
          <span>{chain.prefix}</span>
        </div>
      )}
      <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-2">
        {chain.steps.map((step, i) => (
          <div key={i} className="flex flex-col md:flex-row md:items-center gap-2 min-w-0">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white dark:bg-[#141e22] border border-[#cfe0e5] dark:border-[#294550] shadow-xs">
              <span className="w-5 h-5 rounded-md bg-[#134e5e] text-white font-mono text-[11px] font-bold flex items-center justify-center shrink-0 tabular-nums">
                {i + 1}
              </span>
              <span className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-snug">
                {step}
              </span>
            </div>
            {i < chain.steps.length - 1 && (
              <div className="flex items-center justify-center text-[#b5652b] dark:text-[#e59862] shrink-0" aria-hidden="true">
                <ArrowDown className="w-4 h-4 md:hidden arrow-nudge-down" />
                <ArrowLeft className="w-4 h-4 hidden md:block arrow-nudge-rtl" />
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Central interactive mind-map overview connecting the topic root to every learning block.
 */
export function TopicMindMapOverview({
  topicTitle,
  sections,
  hasDefinitions,
  hasDates,
  hasCauseEffect,
  hasFiguresOrPlaces,
  hasTables,
  hasRememberPoints,
  onJumpToSection,
}: {
  topicTitle: string;
  sections: TopicContentSection[];
  hasDefinitions: boolean;
  hasDates: boolean;
  hasCauseEffect: boolean;
  hasFiguresOrPlaces: boolean;
  hasTables: boolean;
  hasRememberPoints: boolean;
  onJumpToSection: (anchorId: string) => void;
}) {
  const extraNodes: Array<{ id: string; label: string; hint: string; icon: ReactNode; accent: string }> = [];
  if (hasDates) {
    extraNodes.push({
      id: 'flow-timeline',
      label: 'الخط الزمني',
      hint: 'ترتيب التواريخ',
      icon: <Calendar className="w-3.5 h-3.5 shrink-0" />,
      accent: 'border-[#b5652b]/50 text-[#964f1d] dark:text-[#e59862]',
    });
  }
  if (hasCauseEffect) {
    extraNodes.push({
      id: 'flow-cause-effect',
      label: 'السبب والنتيجة',
      hint: 'روابط سببية',
      icon: <GitBranch className="w-3.5 h-3.5 shrink-0" />,
      accent: 'border-[#134e5e]/50 text-[#134e5e] dark:text-[#6cb8cb]',
    });
  }
  if (hasDefinitions) {
    extraNodes.push({
      id: 'flow-definitions',
      label: 'بطاقات المفاهيم',
      hint: 'تثبيت التعريفات',
      icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
      accent: 'border-emerald-600/40 text-emerald-800 dark:text-emerald-300',
    });
  }
  if (hasFiguresOrPlaces) {
    extraNodes.push({
      id: 'flow-entities',
      label: 'شخصيات وأماكن',
      hint: 'أعلام ومواقع',
      icon: <Users className="w-3.5 h-3.5 shrink-0" />,
      accent: 'border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-200',
    });
  }
  if (hasTables) {
    extraNodes.push({
      id: 'flow-tables',
      label: 'جداول المقارنة',
      hint: 'الفروق الأساسية',
      icon: <Table2 className="w-3.5 h-3.5 shrink-0" />,
      accent: 'border-[#134e5e]/40 text-[#134e5e] dark:text-[#6cb8cb]',
    });
  }
  if (hasRememberPoints) {
    extraNodes.push({
      id: 'flow-remember',
      label: 'خلاصة الحفظ',
      hint: 'قائمة تحقق سريعة',
      icon: <Lightbulb className="w-3.5 h-3.5 shrink-0" />,
      accent: 'border-[#b5652b]/50 text-[#964f1d] dark:text-[#e59862]',
    });
  }

  return (
    <ScrollReveal variant="scale-in">
      <section
        aria-label="خريطة الموضوع الذهنية"
        className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
            <GitBranch className="w-5 h-5" />
            <h2 className="text-base sm:text-lg font-display font-bold">
              خريطة الدرس السريعة — اضغط على أي فرع للانتقال إليه
            </h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {formatArabicCount(sections.length, 'محور رئيسي واحد', 'محوران رئيسيان', 'محاور رئيسية')}
          </span>
        </div>

        {/* Root Node */}
        <div className="flex flex-col items-center">
          <div className="hub-glow w-full max-w-xl text-center px-5 py-3.5 rounded-xl bg-gradient-to-l from-[#134e5e] to-[#1a6275] dark:from-[#1b434f] dark:to-[#134e5e] text-white font-display font-bold text-base sm:text-lg leading-snug">
            {topicTitle}
          </div>

          {/* Vertical stem down from root */}
          <div className="w-0.5 h-6 bg-[#134e5e]/35 dark:bg-[#5eaec2]/40" aria-hidden="true" />

          {/* Primary Section Branches */}
          {sections.length > 0 && (
            <div className={`w-full relative ${sections.length === 1 ? 'max-w-md' : ''}`}>
              {/* Mathematically exact horizontal trunk bar on desktop */}
              {sections.length === 2 && (
                <div
                  className="hidden sm:block absolute top-0 inset-x-1/4 h-0.5 bg-[#134e5e]/25 dark:bg-[#5eaec2]/30"
                  aria-hidden="true"
                />
              )}
              {sections.length >= 3 && (
                <div
                  className="hidden lg:block absolute top-0 inset-x-[16.6667%] h-0.5 bg-[#134e5e]/25 dark:bg-[#5eaec2]/30"
                  aria-hidden="true"
                />
              )}
              <div
                className={`grid grid-cols-1 ${
                  sections.length === 1
                    ? ''
                    : sections.length === 2
                      ? 'sm:grid-cols-2'
                      : 'sm:grid-cols-2 lg:grid-cols-3'
                } gap-3`}
              >
                {sections.map((sec, idx) => {
                  const pattern = classifySectionPattern(sec);
                  return (
                    <div key={idx} className="flex flex-col items-center">
                      {sections.length >= 2 && (
                        <div
                          className={`hidden ${sections.length === 2 ? 'sm:block' : 'lg:block'} w-0.5 h-4 bg-[#134e5e]/25 dark:bg-[#5eaec2]/30`}
                          aria-hidden="true"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => onJumpToSection(`flow-sec-${idx}`)}
                        className="w-full h-full text-right p-3.5 rounded-xl bg-[#f4f8f9] dark:bg-[#0f191d] border border-[#cde0e5] dark:border-[#243f4a] hover:border-[#134e5e] dark:hover:border-[#5eaec2] hover:bg-[#e8f2f5] dark:hover:bg-[#152830] hover:-translate-y-0.5 transition-all flex items-start gap-3 group"
                      >
                        <span className="w-7 h-7 rounded-lg bg-[#134e5e] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-display font-bold text-sm text-slate-900 dark:text-white group-hover:text-[#134e5e] dark:group-hover:text-[#7ac2d4] leading-snug">
                            {sec.heading}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {pattern === 'stages'
                              ? 'مخطط مراحل متسلسلة'
                              : pattern === 'contrast'
                                ? 'مقارنة بصرية'
                                : sec.bullets && sec.bullets.length > 0
                                  ? formatArabicCount(sec.bullets.length, 'فرع فرعي واحد', 'فرعان فرعيان', 'فروع فرعية')
                                  : formatArabicCount(sec.paragraphs.length, 'فكرة أساسية واحدة', 'فكرتان أساسيتان', 'أفكار أساسية')}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Secondary Study Tools Row */}
          {extraNodes.length > 0 && (
            <>
              <div className="w-0.5 h-5 bg-slate-300 dark:bg-slate-700 mt-2" aria-hidden="true" />
              <div className="flex flex-wrap items-center justify-center gap-2.5 w-full">
                {extraNodes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onJumpToSection(n.id)}
                    className={`px-3.5 py-2 rounded-lg border bg-white dark:bg-[#0f171a] hover:bg-slate-50 dark:hover:bg-slate-800/80 hover:-translate-y-0.5 transition-all text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 ${n.accent}`}
                  >
                    {n.icon}
                    <span>{n.label}</span>
                    <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                      · {n.hint}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </section>
    </ScrollReveal>
  );
}

/**
 * Renders a textbook section intelligently as:
 * - Connected Stage Process Flowchart (`[1] ↓ [2] ↓ [3]`) for sequential/stage sections
 * - Side-by-side contrast layout for comparison sections
 * - Inline node chain diagrams for paragraphs/bullets with explicit `←` arrows
 * - Clean branching cards for all other sections
 */
export function SectionBranchFlow({
  section,
  index,
}: {
  section: TopicContentSection;
  index: number;
}) {
  const hasBullets = Boolean(section.bullets && section.bullets.length > 0);
  const hasParagraphs = section.paragraphs.length > 0;
  const pattern = classifySectionPattern(section);

  return (
    <ScrollReveal variant="fade-up" delayMs={Math.min(index * 45, 160)}>
      <section
        id={`flow-sec-${index}`}
        className="scroll-mt-24 bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7"
      >
        {/* Root Node Header */}
        <div className="flex items-start gap-3.5">
          <div className="flex flex-col items-center self-stretch shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#134e5e] text-white font-mono text-sm font-bold flex items-center justify-center tabular-nums shrink-0 shadow-xs">
              {index + 1}
            </div>
            {(hasBullets || section.paragraphs.length > 1) && (
              <div className="w-0.5 flex-1 bg-[#134e5e]/15 dark:bg-[#5eaec2]/20 mt-2 rounded-full" aria-hidden="true" />
            )}
          </div>

          <div className="flex-1 min-w-0 space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pt-1">
              <h2 className="text-lg sm:text-xl font-display font-bold text-[#134e5e] dark:text-[#7ac2d4] leading-snug">
                {section.heading}
              </h2>
              {pattern === 'stages' && (
                <span className="text-[11px] font-semibold text-[#964f1d] dark:text-[#e59862]">
                  مسار متسلسل ({section.bullets?.length ?? 0} مراحل)
                </span>
              )}
              {pattern === 'contrast' && (
                <span className="text-[11px] font-semibold text-[#134e5e] dark:text-[#7ac2d4]">
                  مقارنة مباشرة
                </span>
              )}
            </div>

            {/* Paragraphs — detect inline arrow chains automatically */}
            {hasParagraphs && (
              <div className="space-y-3">
                {section.paragraphs.map((p, pIdx) => {
                  const chain = extractInlineChain(p);
                  if (chain) {
                    return <InlineChainDiagram key={pIdx} chain={chain} />;
                  }
                  return (
                    <div
                      key={pIdx}
                      className="p-3.5 sm:p-4 rounded-l-xl rounded-r-sm bg-[#f5f8f9] dark:bg-[#0f181c] border-r-3 border-[#134e5e]/60 dark:border-[#5eaec2]/60 text-[15px] sm:text-base leading-8 text-slate-800 dark:text-slate-100"
                    >
                      {p}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Bullets transformed based on smart pattern classification */}
            {hasBullets && pattern === 'stages' && (
              <ol className="space-y-0 pt-1">
                {section.bullets!.map((bullet, bIdx) => {
                  const chain = extractInlineChain(bullet);
                  const { title, body } = splitBranchText(bullet);
                  const isLast = bIdx === section.bullets!.length - 1;
                  return (
                    <li key={bIdx} className="flex items-stretch gap-3">
                      <div className="flex flex-col items-center shrink-0 pt-3">
                        <span className="w-7 h-7 rounded-full bg-[#b5652b] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums shadow-xs">
                          {bIdx + 1}
                        </span>
                        {!isLast && (
                          <div className="flex flex-col items-center flex-1 my-1" aria-hidden="true">
                            <div className="w-0.5 flex-1 min-h-[14px] bg-[#b5652b]/35 dark:bg-[#e59862]/35" />
                            <ArrowDown className="w-3.5 h-3.5 -mt-1 text-[#b5652b] dark:text-[#e59862] arrow-nudge-down" />
                          </div>
                        )}
                      </div>
                      <div className={`flex-1 min-w-0 ${isLast ? '' : 'pb-3.5'}`}>
                        {chain ? (
                          <InlineChainDiagram chain={chain} />
                        ) : (
                          <div className="p-4 rounded-xl bg-[#fdf8f3] dark:bg-[#1d1712] border border-[#eed7c1] dark:border-[#4b3523] hover:border-[#b5652b] dark:hover:border-[#e59862] transition-colors space-y-1">
                            {title && (
                              <h3 className="font-display font-bold text-sm sm:text-[15px] text-[#964f1d] dark:text-[#e59862] leading-snug">
                                {title}
                              </h3>
                            )}
                            <p className="text-sm sm:text-[15px] leading-7 text-slate-800 dark:text-slate-100">
                              {body}
                            </p>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {hasBullets && pattern === 'contrast' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {section.bullets!.map((bullet, bIdx) => {
                  const chain = extractInlineChain(bullet);
                  if (chain) return <InlineChainDiagram key={bIdx} chain={chain} />;
                  const { title, body } = splitBranchText(bullet);
                  const isWarm = bIdx % 2 === 1;
                  return (
                    <div
                      key={bIdx}
                      className={`p-4 rounded-xl border-t-3 transition-colors space-y-1.5 ${
                        isWarm
                          ? 'bg-[#fdf8f3] dark:bg-[#1d1712] border border-[#eed7c1] border-t-[#b5652b] dark:border-[#4b3523] dark:border-t-[#e59862]'
                          : 'bg-[#f4f8f9] dark:bg-[#0f191d] border border-[#cde0e5] border-t-[#134e5e] dark:border-[#243f4a] dark:border-t-[#5eaec2]'
                      }`}
                    >
                      {title && (
                        <h3
                          className={`font-display font-bold text-sm sm:text-[15px] leading-snug ${
                            isWarm
                              ? 'text-[#964f1d] dark:text-[#e59862]'
                              : 'text-[#134e5e] dark:text-[#7ac2d4]'
                          }`}
                        >
                          {title}
                        </h3>
                      )}
                      <p className="text-sm sm:text-[15px] leading-7 text-slate-800 dark:text-slate-200">
                        {body}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}

            {hasBullets && (pattern === 'branches' || pattern === 'checklist') && (
              <div className="space-y-2.5 pt-1">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <ArrowDown className="w-3.5 h-3.5 text-[#b5652b] arrow-nudge-down" />
                  <span>العناصر الأساسية ({section.bullets!.length})</span>
                </div>
                <div
                  className={`grid grid-cols-1 ${
                    section.bullets!.length === 3
                      ? 'md:grid-cols-2 lg:grid-cols-3'
                      : section.bullets!.length >= 2
                        ? 'md:grid-cols-2'
                        : ''
                  } gap-3`}
                >
                  {section.bullets!.map((bullet, bIdx) => {
                    const chain = extractInlineChain(bullet);
                    if (chain) {
                      return (
                        <div key={bIdx} className={section.bullets!.length >= 2 ? 'md:col-span-2 lg:col-span-3' : ''}>
                          <InlineChainDiagram chain={chain} />
                        </div>
                      );
                    }
                    const { title, body } = splitBranchText(bullet);
                    return (
                      <div
                        key={bIdx}
                        className="relative p-4 rounded-xl bg-white dark:bg-[#0d1417] border border-slate-200 dark:border-slate-700/90 hover:border-[#b5652b]/60 dark:hover:border-[#e59862]/60 hover:-translate-y-0.5 transition-all flex flex-col gap-1.5"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-md bg-[#fdf3ea] dark:bg-[#2b1f15] text-[#964f1d] dark:text-[#e59862] font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                            {index + 1}.{bIdx + 1}
                          </span>
                          {title && (
                            <h3 className="font-display font-bold text-sm sm:text-[15px] text-slate-900 dark:text-white leading-snug">
                              {title}
                            </h3>
                          )}
                        </div>
                        <p className="text-sm sm:text-[15px] leading-7 text-slate-700 dark:text-slate-200 pr-8">
                          {body}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>
    </ScrollReveal>
  );
}

/**
 * Interactive directional Timeline Flowchart with click-to-spotlight details & RTL animated arrows.
 */
export function TimelineFlowchart({ dates }: { dates: TopicDateEvent[] }) {
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);

  return (
    <ScrollReveal variant="fade-up">
      <section
        id="flow-timeline"
        className="scroll-mt-24 bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
            <Calendar className="w-5 h-5" />
            <h2 className="text-lg font-display font-bold">مخطط التسلسل الزمني</h2>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            من الأقدم إلى الأحدث ({formatArabicCount(dates.length, 'محطة واحدة', 'محطتان', 'محطات')}) · اضغط لتركيز المحطة
          </span>
        </div>

        {/* Desktop horizontal/wrapping directional nodes */}
        <div
          className={`hidden md:grid gap-x-8 gap-y-5 ${
            dates.length === 1
              ? 'grid-cols-1 max-w-xl'
              : dates.length === 2
                ? 'md:grid-cols-2'
                : dates.length === 4
                  ? 'md:grid-cols-2 lg:grid-cols-4'
                  : 'md:grid-cols-2 lg:grid-cols-3'
          }`}
        >
          {dates.map((item, i) => {
            const lgCols = dates.length === 4 ? 4 : dates.length === 2 ? 2 : 3;
            const isSelected = focusedIdx === i;
            return (
              <div key={i} className="relative flex flex-col">
                <button
                  type="button"
                  onClick={() => setFocusedIdx((prev) => (prev === i ? null : i))}
                  aria-pressed={isSelected}
                  className={`flex-1 text-right p-4 rounded-xl border transition-all space-y-1.5 ${
                    isSelected
                      ? 'bg-[#fdf1e3] dark:bg-[#2c2015] border-[#b5652b] dark:border-[#e59862] shadow-sm -translate-y-0.5'
                      : 'bg-[#fdf8f3] dark:bg-[#1d1712] border-[#eed7c1] dark:border-[#4b3523] hover:border-[#b5652b]/70 hover:-translate-y-0.5'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-sm text-[#964f1d] dark:text-[#e59862] tabular-nums">
                      {item.date}
                    </span>
                    <span
                      className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                        isSelected
                          ? 'bg-[#b5652b] text-white'
                          : 'text-slate-400'
                      }`}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                  </div>
                  <p className="text-sm leading-7 text-slate-800 dark:text-slate-100">{item.event}</p>
                </button>
                {/* Animated connector arrow to next card on same row */}
                {i < dates.length - 1 && (i + 1) % lgCols !== 0 && (
                  <ArrowLeft
                    className="hidden lg:block w-5 h-5 text-[#b5652b] absolute -left-6.5 top-1/2 -translate-y-1/2 arrow-nudge-rtl"
                    aria-hidden="true"
                  />
                )}
                {i < dates.length - 1 && (i + 1) % 2 !== 0 && (
                  <ArrowLeft
                    className="hidden md:block lg:hidden w-5 h-5 text-[#b5652b] absolute -left-6.5 top-1/2 -translate-y-1/2 arrow-nudge-rtl"
                    aria-hidden="true"
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Focused Spotlight Detail Panel (Desktop & Mobile) */}
        {focusedIdx !== null && dates[focusedIdx] && (
          <div className="rounded-xl bg-[#f4f8f9] dark:bg-[#0f191d] border border-[#134e5e]/30 dark:border-[#5eaec2]/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4]">
                <span>المحطة {focusedIdx + 1} من {dates.length}</span>
                <span>·</span>
                <span className="font-mono tabular-nums text-[#964f1d] dark:text-[#e59862]">
                  {dates[focusedIdx].date}
                </span>
              </div>
              <p className="text-sm sm:text-base font-medium text-slate-900 dark:text-white leading-7">
                {dates[focusedIdx].event}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={focusedIdx === 0}
                onClick={() => setFocusedIdx((prev) => (prev !== null && prev > 0 ? prev - 1 : prev))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 hover:bg-white dark:hover:bg-slate-800"
              >
                السابق
              </button>
              <button
                type="button"
                disabled={focusedIdx === dates.length - 1}
                onClick={() => setFocusedIdx((prev) => (prev !== null && prev < dates.length - 1 ? prev + 1 : prev))}
                className="px-3 py-1.5 rounded-lg bg-[#134e5e] text-white text-xs font-semibold disabled:opacity-40 hover:bg-[#0e3d4a]"
              >
                التالي
              </button>
            </div>
          </div>
        )}

        {/* Mobile vertical connected flow track */}
        <ol className="md:hidden space-y-0">
          {dates.map((item, i) => {
            const isSelected = focusedIdx === i;
            return (
              <li key={i} className="relative flex items-stretch gap-3">
                <div className="flex flex-col items-center shrink-0">
                  <span
                    className={`w-7 h-7 rounded-full text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 ${
                      isSelected ? 'bg-[#134e5e]' : 'bg-[#b5652b]'
                    }`}
                  >
                    {i + 1}
                  </span>
                  {i < dates.length - 1 && (
                    <div className="w-0.5 flex-1 bg-[#b5652b]/35 my-1" aria-hidden="true" />
                  )}
                </div>
                <div className="flex-1 pb-4 min-w-0">
                  <button
                    type="button"
                    onClick={() => setFocusedIdx((prev) => (prev === i ? null : i))}
                    className={`w-full text-right p-3.5 rounded-xl border transition-colors ${
                      isSelected
                        ? 'bg-[#fdf1e3] dark:bg-[#2c2015] border-[#b5652b]'
                        : 'bg-[#fdf8f3] dark:bg-[#1d1712] border-[#eed7c1] dark:border-[#4b3523]'
                    }`}
                  >
                    <div className="font-mono font-bold text-sm text-[#964f1d] dark:text-[#e59862] tabular-nums">
                      {item.date}
                    </div>
                    <p className="text-sm leading-7 text-slate-800 dark:text-slate-100 mt-0.5">
                      {item.event}
                    </p>
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
    </ScrollReveal>
  );
}

/**
 * Interactive Cause -> Effect Flowchart Chains with Active Recall mode.
 */
export function CauseEffectFlowchart({ items }: { items: TopicCauseEffect[] }) {
  const [quizMode, setQuizMode] = useState(false);
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});

  const toggleQuizMode = () => {
    setQuizMode((prev) => !prev);
    setRevealed({});
  };

  return (
    <ScrollReveal variant="fade-up">
      <section
        id="flow-cause-effect"
        className="scroll-mt-24 bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
            <GitBranch className="w-5 h-5" />
            <h2 className="text-lg font-display font-bold">مخطط السبب ← النتيجة</h2>
          </div>
          <button
            type="button"
            onClick={toggleQuizMode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#134e5e]/35 dark:border-[#5eaec2]/40 text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] hover:bg-[#e6f0f2] dark:hover:bg-[#1a2f37] transition-colors"
          >
            {quizMode ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>{quizMode ? 'إظهار النتائج' : 'إخفاء النتائج للمراجعة'}</span>
          </button>
        </div>

        <div className="space-y-4">
          {items.map((pair, i) => {
            const isHidden = quizMode && !revealed[i];
            return (
              <div
                key={i}
                className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] items-stretch gap-2.5 md:gap-3"
              >
                {/* Cause Box */}
                <div className="p-4 rounded-xl bg-[#fdf7f1] dark:bg-[#211912] border border-[#eccdb1] dark:border-[#4e3521] flex flex-col justify-center">
                  <div className="text-xs font-bold text-[#964f1d] dark:text-[#e59862] mb-1">
                    السبب {i + 1}
                  </div>
                  <p className="text-sm sm:text-[15px] leading-7 text-slate-800 dark:text-slate-100">
                    {pair.cause}
                  </p>
                </div>

                {/* Animated Arrow Connector */}
                <div className="flex items-center justify-center text-[#134e5e] dark:text-[#5eaec2]" aria-hidden="true">
                  <ArrowDown className="w-5 h-5 md:hidden arrow-nudge-down" />
                  <div className="hidden md:flex items-center justify-center w-9 h-9 rounded-full bg-[#e6f0f2] dark:bg-[#1d343d]">
                    <ArrowLeft className="w-4.5 h-4.5 arrow-nudge-rtl" />
                  </div>
                </div>

                {/* Effect Box (Interactive when quizMode is ON) */}
                {isHidden ? (
                  <button
                    type="button"
                    onClick={() => setRevealed((prev) => ({ ...prev, [i]: true }))}
                    className="p-4 rounded-xl bg-slate-50 dark:bg-[#0d1417] border-2 border-dashed border-[#134e5e]/40 dark:border-[#5eaec2]/40 hover:border-[#134e5e] dark:hover:border-[#5eaec2] flex flex-col items-center justify-center gap-1.5 text-center transition-colors min-h-[96px]"
                  >
                    <Eye className="w-4 h-4 text-[#134e5e] dark:text-[#7ac2d4]" />
                    <span className="text-xs font-bold text-[#134e5e] dark:text-[#7ac2d4]">
                      ما النتيجة المترتبة؟ اضغط لإظهار الإجابة
                    </span>
                  </button>
                ) : (
                  <div className="p-4 rounded-xl bg-[#f0f6f8] dark:bg-[#122026] border border-[#c6dce2] dark:border-[#24424d] flex flex-col justify-center">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-xs font-bold text-[#134e5e] dark:text-[#7ac2d4]">
                        أدى إلى (النتيجة)
                      </span>
                      {quizMode && (
                        <button
                          type="button"
                          onClick={() => setRevealed((prev) => ({ ...prev, [i]: false }))}
                          className="text-[11px] text-slate-500 hover:underline"
                        >
                          إخفاء
                        </button>
                      )}
                    </div>
                    <p className="text-sm sm:text-[15px] leading-7 text-slate-800 dark:text-slate-100">
                      {pair.effect}
                    </p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </ScrollReveal>
  );
}

/**
 * Interactive click-to-reveal concept flashcards so studying is active rather than passive.
 */
export function DefinitionFlashcards({ definitions }: { definitions: TopicDefinition[] }) {
  const [revealed, setRevealed] = useState<Record<number, boolean>>({});
  const allRevealed = definitions.every((_, i) => revealed[i]);

  const toggle = (idx: number) => {
    setRevealed((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const toggleAll = () => {
    if (allRevealed) {
      setRevealed({});
    } else {
      const next: Record<number, boolean> = {};
      definitions.forEach((_, i) => {
        next[i] = true;
      });
      setRevealed(next);
    }
  };

  return (
    <ScrollReveal variant="fade-up">
      <section
        id="flow-definitions"
        className="scroll-mt-24 bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
            <BookOpen className="w-5 h-5" />
            <h2 className="text-lg font-display font-bold">بطاقات المفاهيم (اضغط لاختبار تذكّرك)</h2>
          </div>
          <button
            type="button"
            onClick={toggleAll}
            className="text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] hover:underline"
          >
            {allRevealed ? 'إخفاء التعريفات' : 'إظهار الكل'}
          </button>
        </div>

        <div
          className={`grid grid-cols-1 ${
            definitions.length === 1
              ? ''
              : definitions.length === 3
                ? 'md:grid-cols-2 lg:grid-cols-3'
                : 'md:grid-cols-2'
          } gap-3`}
        >
          {definitions.map((def, i) => {
            const isOpen = Boolean(revealed[i]);
            return (
              <button
                key={i}
                type="button"
                onClick={() => toggle(i)}
                className={`text-right p-4 rounded-xl border transition-all min-h-[104px] flex flex-col justify-between gap-2 ${
                  isOpen
                    ? 'bg-[#f0f6f8] dark:bg-[#122026] border-[#134e5e]/50 dark:border-[#5eaec2]/50'
                    : 'bg-slate-50/70 dark:bg-[#0d1417] border-slate-200 dark:border-slate-700 hover:border-[#134e5e]/60 hover:-translate-y-0.5'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display font-bold text-base text-slate-900 dark:text-white">
                    {def.term}
                  </span>
                  <span className="text-[11px] font-medium text-[#134e5e] dark:text-[#7ac2d4] shrink-0">
                    {isOpen ? 'إخفاء' : 'اكشف التعريف'}
                  </span>
                </div>
                {isOpen ? (
                  <p className="text-sm leading-7 text-slate-800 dark:text-slate-200">
                    {def.definition}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    حاول أن تشرح المفهوم ذهنياً ثم اضغط للتأكد من التعريف الدقيق.
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>
    </ScrollReveal>
  );
}

/**
 * Key Facts presented as crisp scannable numbered visual nodes.
 */
export function KeyFactsGrid({ facts }: { facts: string[] }) {
  return (
    <ScrollReveal variant="fade-up">
      <section className="bg-[#f0f6f8] dark:bg-[#122026] border border-[#cfe0e5] dark:border-[#233d47] rounded-2xl p-5 sm:p-7 space-y-4">
        <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
          <Compass className="w-5 h-5" />
          <h2 className="text-lg font-display font-bold">حقائق سريعة في لمحة</h2>
        </div>
        <div className={`grid grid-cols-1 ${facts.length >= 2 ? 'md:grid-cols-2' : ''} gap-3`}>
          {facts.map((fact, idx) => (
            <div
              key={idx}
              className={`flex items-start gap-3 p-3.5 rounded-xl bg-white/90 dark:bg-[#0d1417] border border-[#d4e4e8] dark:border-[#253f49] hover:border-[#134e5e]/45 transition-colors ${
                facts.length > 2 && facts.length % 2 === 1 && idx === facts.length - 1
                  ? 'md:col-span-2'
                  : ''
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-[#134e5e] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                {idx + 1}
              </span>
              <p className="text-sm leading-7 text-slate-800 dark:text-slate-200">{fact}</p>
            </div>
          ))}
        </div>
      </section>
    </ScrollReveal>
  );
}

/**
 * Figures & Places visual node cards.
 */
export function KeyEntitiesVisual({
  figures,
  places,
}: {
  figures?: TopicFigure[];
  places?: TopicPlace[];
}) {
  const hasFigures = Boolean(figures && figures.length > 0);
  const hasPlaces = Boolean(places && places.length > 0);
  return (
    <ScrollReveal variant="fade-up">
      <div
        id="flow-entities"
        className={`scroll-mt-24 grid grid-cols-1 ${hasFigures && hasPlaces ? 'md:grid-cols-2' : ''} gap-5`}
      >
        {hasFigures && (
          <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
              <Users className="w-5 h-5" />
              <h2 className="text-base font-display font-bold">شخصيات محورية</h2>
            </div>
            <div className={`grid grid-cols-1 ${!hasPlaces && figures!.length >= 2 ? 'md:grid-cols-2' : ''} gap-2.5`}>
              {figures!.map((fig, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#0f171a] border border-slate-200/80 dark:border-slate-800 hover:border-[#134e5e]/40 transition-colors"
                >
                  <span className="w-8 h-8 rounded-lg bg-[#e6f0f2] dark:bg-[#1f343c] text-[#134e5e] dark:text-[#7ac2d4] flex items-center justify-center shrink-0">
                    <User className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 text-sm">
                    <div className="font-bold text-slate-900 dark:text-white">{fig.name}</div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5 leading-6">{fig.role}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
        {places && places.length > 0 && (
          <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-3.5">
            <div className="flex items-center gap-2 text-[#134e5e] dark:text-[#6cb8cb]">
              <MapPin className="w-5 h-5" />
              <h2 className="text-base font-display font-bold">أماكن ومواقع تاريخية</h2>
            </div>
            <div className="space-y-2.5">
              {places.map((pl, i) => (
                <div
                  key={i}
                  className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-[#0f171a] border border-slate-200/80 dark:border-slate-800 hover:border-[#b5652b]/40 transition-colors"
                >
                  <span className="w-8 h-8 rounded-lg bg-[#fdf3ea] dark:bg-[#2b1f15] text-[#964f1d] dark:text-[#e59862] flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </span>
                  <div className="min-w-0 text-sm">
                    <div className="font-bold text-slate-900 dark:text-white">{pl.name}</div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5 leading-6">{pl.significance}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </ScrollReveal>
  );
}

/**
 * Dual-mode Comparison Visual:
 * - Side-by-side comparison cards (easy to read on mobile & visual study)
 * - Classic matrix comparison table
 */
export function ComparisonTablesVisual({ tables }: { tables: LessonComparisonTable[] }) {
  const [modes, setModes] = useState<Record<number, 'table' | 'cards'>>({});

  return (
    <div id="flow-tables" className="scroll-mt-24 space-y-5">
      {tables.map((tbl, tIdx) => {
        const mode = modes[tIdx] ?? 'cards';
        const canShowCards = tbl.headers.length >= 2;
        return (
          <ScrollReveal key={tIdx} variant="fade-up">
            <section className="bg-white dark:bg-[#141e22] border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-display font-bold text-slate-900 dark:text-white">
                    {tbl.title}
                  </h2>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {tbl.sourcePageRef}
                  </span>
                </div>
                {canShowCards && (
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0d1417] border border-slate-200 dark:border-slate-800">
                    <button
                      type="button"
                      onClick={() => setModes((prev) => ({ ...prev, [tIdx]: 'cards' }))}
                      aria-pressed={mode === 'cards'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        mode === 'cards'
                          ? 'bg-white dark:bg-[#1a2b32] text-[#134e5e] dark:text-[#7ac2d4] shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>بطاقات مقارنة</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModes((prev) => ({ ...prev, [tIdx]: 'table' }))}
                      aria-pressed={mode === 'table'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        mode === 'table'
                          ? 'bg-white dark:bg-[#1a2b32] text-[#134e5e] dark:text-[#7ac2d4] shadow-xs'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      <Table2 className="w-3.5 h-3.5" />
                      <span>جدول</span>
                    </button>
                  </div>
                )}
              </div>

              {mode === 'cards' && canShowCards ? (
                <div className="space-y-3">
                  {tbl.rows.map((row, rIdx) => (
                    <div
                      key={rIdx}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                    >
                      <div className="px-4 py-2.5 bg-[#f4f8f9] dark:bg-[#0f191d] border-b border-slate-200 dark:border-slate-800 text-sm font-display font-bold text-[#134e5e] dark:text-[#7ac2d4]">
                        {row[0]}
                      </div>
                      <div
                        className={`grid grid-cols-1 ${
                          tbl.headers.length === 2
                            ? ''
                            : tbl.headers.length === 3
                              ? 'sm:grid-cols-2'
                              : 'sm:grid-cols-2 lg:grid-cols-3'
                        } divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-slate-200 dark:divide-slate-800`}
                      >
                        {row.slice(1).map((cell, cIdx) => (
                          <div
                            key={cIdx}
                            className={`p-3.5 space-y-1 ${
                              cIdx % 2 === 1
                                ? 'bg-[#fdfaf6] dark:bg-[#191512]'
                                : 'bg-white dark:bg-[#141e22]'
                            }`}
                          >
                            <div
                              className={`text-[11px] font-bold ${
                                cIdx % 2 === 1
                                  ? 'text-[#964f1d] dark:text-[#e59862]'
                                  : 'text-[#134e5e] dark:text-[#7ac2d4]'
                              }`}
                            >
                              {tbl.headers[cIdx + 1] ?? ''}
                            </div>
                            <p className="text-sm leading-6 text-slate-800 dark:text-slate-200">
                              {cell}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto -mx-2 px-2">
                  <table className="w-full min-w-[520px] text-sm border-collapse rounded-xl overflow-hidden">
                    <thead>
                      <tr className="bg-[#134e5e] text-white">
                        {tbl.headers.map((h, i) => (
                          <th key={i} className="text-right font-semibold py-3 px-4 border border-[#0e3d4a]">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {tbl.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="odd:bg-white even:bg-[#f5f8f9] dark:odd:bg-[#141e22] dark:even:bg-[#10181c]"
                        >
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`py-3 px-4 border border-slate-200 dark:border-slate-800 leading-6 align-top ${
                                cIdx === 0
                                  ? 'font-semibold text-[#134e5e] dark:text-[#7ac2d4]'
                                  : 'text-slate-800 dark:text-slate-200'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </ScrollReveal>
        );
      })}
    </div>
  );
}

/**
 * Interactive memory checklist turning passive bullet points into active self-checks.
 */
export function RememberChecklist({ points }: { points: string[] }) {
  const [checked, setChecked] = useState<Record<number, boolean>>({});
  const doneCount = Object.values(checked).filter(Boolean).length;

  return (
    <ScrollReveal variant="fade-up">
      <section
        id="flow-remember"
        className="scroll-mt-24 bg-[#fdf6ef] dark:bg-[#221912] border border-[#f0d8c0] dark:border-[#4b3523] rounded-2xl p-5 sm:p-7 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#964f1d] dark:text-[#e59862]">
            <Lightbulb className="w-5 h-5" />
            <h2 className="text-lg font-display font-bold">خلاصة الحفظ — علّم على كل نقطة فهمتها</h2>
          </div>
          <span className="font-mono text-xs font-bold tabular-nums text-[#964f1d] dark:text-[#e59862]">
            {doneCount} / {points.length}
          </span>
        </div>

        <div className="w-full h-1.5 rounded-full bg-[#f0d8c0] dark:bg-[#3f2c1c] overflow-hidden">
          <div
            className="h-full bg-[#b5652b] dark:bg-[#e59862] rounded-full transition-all duration-300"
            style={{ width: `${points.length > 0 ? Math.round((doneCount / points.length) * 100) : 0}%` }}
          />
        </div>

        <ul className="space-y-2.5">
          {points.map((pt, i) => {
            const isDone = Boolean(checked[i]);
            return (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => setChecked((prev) => ({ ...prev, [i]: !prev[i] }))}
                  className={`w-full text-right flex items-start gap-3 p-3.5 rounded-xl border transition-colors ${
                    isDone
                      ? 'bg-emerald-50/85 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800/70'
                      : 'bg-white/85 dark:bg-[#16120e] border-[#edd2b6] dark:border-[#4b3523] hover:border-[#b5652b]'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                      isDone
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : 'border-[#b5652b]/60 bg-white dark:bg-transparent'
                    }`}
                  >
                    {isDone && <Check className="w-3.5 h-3.5" />}
                  </span>
                  <span
                    className={`text-sm sm:text-[15px] leading-7 ${
                      isDone
                        ? 'text-emerald-950 dark:text-emerald-100'
                        : 'text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    {pt}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {doneCount === points.length && points.length > 0 && (
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300 pt-1">
            <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
            <span>ممتاز! ثبتّ كل النقاط الأساسية — جرّب الآن أسئلة هذا الموضوع لتأكيد الفهم.</span>
          </div>
        )}
      </section>
    </ScrollReveal>
  );
}
