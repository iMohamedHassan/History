import type {
  CognitiveSkill,
  Difficulty,
  EssayEvaluationResult,
  Question,
  QuestionAttempt,
  SemesterId,
  TopicLearningState,
  TopicMasteryRecord,
  TopicStudyStateRecord,
} from '../../shared/types';
import { matchArabicAnswer, normalizeArabic } from './arabic';

const SKILL_ORDER: Record<CognitiveSkill, number> = {
  recall: 1,
  understanding: 2,
  source_interpretation: 3,
  evidence: 3,
  comparison: 4,
  cause: 5,
  consequence: 5,
  chronology: 6,
  inference: 7,
  counterfactual: 7,
  essay_construction: 8,
};

const DIFFICULTY_ORDER: Record<Difficulty, number> = {
  foundational: 1,
  intermediate: 2,
  advanced: 3,
};

/**
 * Deliberate educational ordering for normal topic and lesson practice:
 * 1. Recall -> 2. Understanding -> 3. Application/Sources -> 4. Comparison
 * -> 5. Cause & Effect -> 6. Chronology -> 7. Analysis/Inference -> 8. Essay
 */
export function orderQuestionsPedagogically(questions: Question[]): Question[] {
  return [...questions].sort((a, b) => {
    const sa = a.type === 'essay' ? 8 : SKILL_ORDER[a.skill] ?? 5;
    const sb = b.type === 'essay' ? 8 : SKILL_ORDER[b.skill] ?? 5;
    if (sa !== sb) return sa - sb;
    const da = DIFFICULTY_ORDER[a.difficulty] ?? 2;
    const db = DIFFICULTY_ORDER[b.difficulty] ?? 2;
    if (da !== db) return da - db;
    const ao = a.isOriginalUserPdf ? 0 : 1;
    const bo = b.isOriginalUserPdf ? 0 : 1;
    if (ao !== bo) return ao - bo;
    return (a.orderInLesson ?? 999) - (b.orderInLesson ?? 999);
  });
}

/**
 * Evaluate objective questions server-side.
 * Returns isCorrect = null for essay items (which receive rubric formative feedback only).
 */
export function evaluateObjectiveAnswer(
  question: Question,
  rawAnswer: string | boolean | string[] | Record<string, string>
): { isCorrect: boolean | null; uncertain?: boolean } {
  switch (question.type) {
    case 'mcq': {
      const expected = String(question.correctAnswer).trim();
      const got = String(rawAnswer ?? '').trim();
      return { isCorrect: got === expected };
    }
    case 'true_false': {
      const expected = Boolean(question.correctAnswer);
      const got =
        typeof rawAnswer === 'boolean'
          ? rawAnswer
          : String(rawAnswer).trim() === 'true' || String(rawAnswer).trim() === 'صح';
      return { isCorrect: got === expected };
    }
    case 'fill_blank':
    case 'short_answer':
    case 'source_analysis':
    case 'timeline_reading':
    case 'comparison': {
      if (typeof question.correctAnswer === 'string' && question.options && question.options.length > 0) {
        return { isCorrect: String(rawAnswer ?? '').trim() === question.correctAnswer.trim() };
      }
      if (Array.isArray(question.correctAnswer)) {
        const expectedParts = question.correctAnswer;
        const studentParts = Array.isArray(rawAnswer)
          ? rawAnswer
          : String(rawAnswer ?? '').split(/[؛;,|/]/).map((s) => s.trim());
        if (studentParts.length < expectedParts.length) {
          return { isCorrect: false };
        }
        let allMatched = true;
        let anyUncertain = false;
        const altPerBlank = question.acceptedAnswers ?? [];
        for (let i = 0; i < expectedParts.length; i++) {
          const alts = altPerBlank
            .filter((a) => a.startsWith(`${i}:`))
            .map((a) => a.slice(2));
          const res = matchArabicAnswer(String(studentParts[i] ?? ''), expectedParts[i], alts);
          if (!res.matched) allMatched = false;
          if (res.uncertain) anyUncertain = true;
        }
        return { isCorrect: allMatched, uncertain: anyUncertain };
      }
      const res = matchArabicAnswer(
        String(rawAnswer ?? ''),
        String(question.correctAnswer),
        question.acceptedAnswers ?? []
      );
      return { isCorrect: res.matched, uncertain: res.uncertain };
    }
    case 'chronology': {
      const expected = Array.isArray(question.correctAnswer)
        ? question.correctAnswer.map((s) => normalizeArabic(s))
        : [];
      const got = Array.isArray(rawAnswer) ? rawAnswer.map((s) => normalizeArabic(s)) : [];
      if (expected.length === 0 || got.length !== expected.length) return { isCorrect: false };
      return { isCorrect: expected.every((val, idx) => val === got[idx]) };
    }
    case 'matching':
    case 'cause_effect': {
      const expected =
        typeof question.correctAnswer === 'object' && !Array.isArray(question.correctAnswer)
          ? (question.correctAnswer as Record<string, string>)
          : {};
      const got =
        typeof rawAnswer === 'object' && rawAnswer !== null && !Array.isArray(rawAnswer)
          ? (rawAnswer as Record<string, string>)
          : {};
      const keys = Object.keys(expected);
      if (keys.length === 0) return { isCorrect: false };
      return {
        isCorrect: keys.every((k) => normalizeArabic(String(got[k] ?? '')) === normalizeArabic(String(expected[k]))),
      };
    }
    case 'essay': {
      return { isCorrect: null };
    }
    default:
      return { isCorrect: false };
  }
}

/**
 * Deterministic rubric-based formative essay evaluator (works without AI).
 * Never presented as an official teacher grade.
 */
export function evaluateEssayWithRubric(question: Question, studentText: string): EssayEvaluationResult {
  const norm = normalizeArabic(studentText);
  const wordCount = norm ? norm.split(' ').filter(Boolean).length : 0;
  const rubric = question.rubric ?? [
    {
      id: 'default-concept',
      label: 'الفكرة التاريخية الأساسية',
      description: 'تحديد المفهوم أو الحدث المحوري بدقة.',
      points: 2,
      keywords: [],
    },
    {
      id: 'default-evidence',
      label: 'الترابط والسببية والأدلة',
      description: 'دعم الإجابة بذكر سبب أو نتيجة أو دليل تاريخي من المنهج.',
      points: 2,
      keywords: [],
    },
  ];

  const criteriaResults = rubric.map((criterion) => {
    const matchedKeywords = criterion.keywords.filter((kw) => norm.includes(normalizeArabic(kw)));
    const ratio =
      criterion.keywords.length === 0
        ? wordCount >= 12
          ? 0.5
          : 0
        : matchedKeywords.length / Math.max(1, Math.min(2, criterion.keywords.length));
    const clampedRatio = Math.min(1, ratio);
    const earnedPoints = Math.round(clampedRatio * criterion.points * 2) / 2;
    const met = earnedPoints >= criterion.points * 0.7;
    return {
      criterionId: criterion.id,
      label: criterion.label,
      maxPoints: criterion.points,
      earnedPoints,
      matchedKeywords,
      missingHint: met ? '' : `راجع نقطة: ${criterion.description}`,
      met,
    };
  });

  const maxScore = rubric.reduce((sum, c) => sum + c.points, 0);
  const formativeScore = Math.round(criteriaResults.reduce((sum, r) => sum + r.earnedPoints, 0) * 2) / 2;
  const strengths = criteriaResults.filter((r) => r.met).map((r) => `تغطية جيدة لمعيار: ${r.label}`);
  const gaps = criteriaResults.filter((r) => !r.met).map((r) => r.missingHint || `تحتاج إلى توضيح أكثر في: ${r.label}`);

  const structureFeedback =
    wordCount < 6
      ? 'الإجابة قصيرة جداً؛ حاول بناء فقرة واضحة تبدأ بتحديد الفكرة الرئيسية ثم السبب أو النتيجة أو الدليل التاريخي.'
      : wordCount < 18
        ? 'بداية جيدة. يُفضَّل ربط الجمل بأدوات سببية وزمنية (مثل: لأن، مما أدى إلى، وبذلك) مع ذكر مثال أو تاريخ محدد.'
        : 'طول الإجابة مناسب لصياغة إجابة مقالية منظمة؛ قارن نقاطك بالنموذج المقترح للتأكد من شمول جميع الأدلة.';

  const confidence: 'high' | 'medium' | 'low' =
    wordCount < 6 ? 'low' : rubric.some((c) => c.keywords.length > 0) ? 'medium' : 'low';

  return {
    source: 'rubric_heuristic',
    isOfficialGrade: false,
    formativeScore,
    maxScore,
    confidence,
    needsHumanReview: confidence === 'low' || (formativeScore > 0 && formativeScore < maxScore),
    criteria: criteriaResults,
    strengths: strengths.length > 0 ? strengths : ['محاولة مسجلة — يمكنك تحسينها بالاسترشاد بالنموذج المقترح أدناه.'],
    gaps,
    structureFeedback,
    disclaimer: 'هذا تقييم تكويني استرشادي وفق معايير التصحيح (Rubric) وليس درجة رسمية من المعلم.',
  };
}

/**
 * Compute transparent topic mastery and distinct learning state (separating reading from practice).
 * Rules:
 * - Opening content alone -> 'studying' (never mastered!)
 * - Marking content read without practice -> 'content_completed' (never mastered!)
 * - Single lucky correct answer -> never mastered!
 * - 'mastered' requires >= 2 distinct independent correct answers (no hints),
 *   accuracy >= 75%, streak >= 2, and >= 1 non-foundational/analytical correct when available.
 */
export function computeTopicMastery(
  topicId: string,
  lessonId: string,
  unitId: string,
  attempts: QuestionAttempt[],
  questionMap: Map<string, Question>,
  nowMs: number = Date.now(),
  studyState?: TopicStudyStateRecord,
  semesterId?: SemesterId
): TopicMasteryRecord {
  const resolvedSem: SemesterId = semesterId ?? studyState?.semesterId ?? (unitId.startsWith('s2-') ? 'sem2' : 'sem1');
  const objectiveAttempts = attempts
    .filter((a) => a.topicId === topicId && a.isCorrect !== null)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  const contentCompleted = Boolean(studyState?.contentCompletedAt);
  const contentCompletedAt = studyState?.contentCompletedAt ?? null;
  const lastStudiedAt = studyState?.lastStudiedAt ?? null;

  if (objectiveAttempts.length === 0) {
    const learningState: TopicLearningState = contentCompleted
      ? 'content_completed'
      : lastStudiedAt
        ? 'studying'
        : 'not_started';
    return {
      semesterId: resolvedSem,
      topicId,
      lessonId,
      unitId,
      learningState,
      contentCompleted,
      contentCompletedAt,
      lastStudiedAt,
      attemptsCount: 0,
      independentCorrectCount: 0,
      distinctCorrectQuestionIds: [],
      hasAnalyticalCorrect: false,
      accuracyPercent: 0,
      masteryLevel: 'not_started',
      streak: 0,
      intervalDays: 0,
      nextReviewAt: null,
      lastAttemptAt: null,
    };
  }

  const correctAttempts = objectiveAttempts.filter((a) => a.isCorrect === true);
  const independentCorrect = correctAttempts.filter((a) => !a.hintUsed);
  const distinctCorrectSet = new Set(independentCorrect.map((a) => a.questionId));

  let hasAnalyticalCorrect = false;
  for (const qId of distinctCorrectSet) {
    const q = questionMap.get(qId);
    if (
      q &&
      (q.difficulty === 'intermediate' ||
        q.difficulty === 'advanced' ||
        q.skill === 'cause' ||
        q.skill === 'consequence' ||
        q.skill === 'comparison' ||
        q.skill === 'inference' ||
        q.skill === 'chronology' ||
        q.skill === 'counterfactual')
    ) {
      hasAnalyticalCorrect = true;
      break;
    }
  }

  let streak = 0;
  for (let i = objectiveAttempts.length - 1; i >= 0; i--) {
    const a = objectiveAttempts[i];
    if (a.isCorrect && !a.hintUsed) streak++;
    else break;
  }

  const accuracyPercent = Math.round((correctAttempts.length / objectiveAttempts.length) * 100);
  const last = objectiveAttempts[objectiveAttempts.length - 1];

  // Check whether any non-foundational question exists for this topic
  const topicHasAnalytical = Array.from(questionMap.values()).some(
    (q) =>
      q.topicId === topicId &&
      q.type !== 'essay' &&
      q.publicationStatus === 'published' &&
      (q.difficulty === 'intermediate' || q.difficulty === 'advanced')
  );

  const isMastered =
    distinctCorrectSet.size >= 2 &&
    accuracyPercent >= 75 &&
    streak >= 2 &&
    (!topicHasAnalytical || hasAnalyticalCorrect);

  let masteryLevel: TopicMasteryRecord['masteryLevel'];
  let learningState: TopicLearningState;
  let intervalDays = 1;

  if (last.isCorrect === false) {
    masteryLevel = 'needs_revision';
    learningState = 'needs_revision';
    intervalDays = 0;
  } else if (isMastered) {
    masteryLevel = 'mastered';
    learningState = 'mastered';
    intervalDays = Math.min(30, Math.pow(2, Math.min(streak, 4)));
  } else if (distinctCorrectSet.size >= 1 && accuracyPercent >= 60) {
    masteryLevel = 'practicing';
    learningState = 'practice_completed';
    intervalDays = Math.max(1, streak);
  } else {
    masteryLevel = 'learning';
    learningState = contentCompleted ? 'content_completed' : 'studying';
    intervalDays = 1;
  }

  const nextReviewAt = new Date(nowMs + intervalDays * 24 * 60 * 60 * 1000).toISOString();

  return {
    semesterId: resolvedSem,
    topicId,
    lessonId,
    unitId,
    learningState,
    contentCompleted,
    contentCompletedAt,
    lastStudiedAt,
    attemptsCount: objectiveAttempts.length,
    independentCorrectCount: independentCorrect.length,
    distinctCorrectQuestionIds: Array.from(distinctCorrectSet),
    hasAnalyticalCorrect,
    accuracyPercent,
    masteryLevel,
    streak,
    intervalDays,
    nextReviewAt,
    lastAttemptAt: last.createdAt,
  };
}

/**
 * Deterministic Fisher-Yates shuffle with optional seed for reproducible tests.
 */
export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Select balanced questions for an exam with zero duplicates.
 * For comprehensive/semester exams, distributes questions evenly across all included units
 * so no unit is accidentally omitted.
 */
export function selectBalancedExamQuestions(
  pool: Question[],
  unitIds: string[],
  targetCount: number,
  rng: () => number = Math.random
): Question[] {
  if (pool.length === 0 || targetCount <= 0) return [];
  const uniquePool = Array.from(new Map(pool.map((q) => [q.id, q])).values());
  if (uniquePool.length <= targetCount) return shuffleArray(uniquePool, rng);

  const activeUnits = unitIds.length > 0 ? unitIds : Array.from(new Set(uniquePool.map((q) => q.unitId)));
  const buckets = new Map<string, Question[]>();
  for (const uId of activeUnits) {
    buckets.set(
      uId,
      shuffleArray(
        uniquePool.filter((q) => q.unitId === uId),
        rng
      )
    );
  }

  const selected: Question[] = [];
  const selectedIds = new Set<string>();
  let round = 0;

  // Round-robin balanced distribution across units
  while (selected.length < targetCount) {
    let addedInRound = false;
    for (const uId of activeUnits) {
      const bucket = buckets.get(uId) ?? [];
      if (round < bucket.length) {
        const candidate = bucket[round];
        if (!selectedIds.has(candidate.id)) {
          selected.push(candidate);
          selectedIds.add(candidate.id);
          addedInRound = true;
          if (selected.length >= targetCount) break;
        }
      }
    }
    if (!addedInRound) break;
    round++;
  }

  // Fallback fill if any remaining slots
  if (selected.length < targetCount) {
    for (const q of shuffleArray(uniquePool, rng)) {
      if (!selectedIds.has(q.id)) {
        selected.push(q);
        selectedIds.add(q.id);
        if (selected.length >= targetCount) break;
      }
    }
  }

  return selected;
}

/**
 * Select balanced questions across BOTH semesters (and across units inside each semester)
 * for a full_year exam with zero duplicates and neither semester omitted.
 */
export function selectBalancedFullYearExamQuestions(
  pool: Question[],
  semesterIds: SemesterId[],
  targetCount: number,
  rng: () => number = Math.random
): Question[] {
  if (pool.length === 0 || targetCount <= 0) return [];
  const uniquePool = Array.from(new Map(pool.map((q) => [q.id, q])).values());
  const activeSems: SemesterId[] =
    semesterIds.length > 0
      ? semesterIds
      : Array.from(new Set(uniquePool.map((q) => q.semesterId)));

  const perSemBase = Math.floor(targetCount / activeSems.length);
  const remainder = targetCount % activeSems.length;

  const selected: Question[] = [];
  const selectedIds = new Set<string>();

  for (let i = 0; i < activeSems.length; i++) {
    const semId = activeSems[i];
    const semPool = uniquePool.filter((q) => q.semesterId === semId);
    const semUnits = Array.from(new Set(semPool.map((q) => q.unitId)));
    const quota = perSemBase + (i < remainder ? 1 : 0);
    const picks = selectBalancedExamQuestions(semPool, semUnits, quota, rng);
    for (const p of picks) {
      if (!selectedIds.has(p.id)) {
        selected.push(p);
        selectedIds.add(p.id);
      }
    }
  }

  // If one semester had fewer questions than its quota, fill remaining slots cleanly without duplicates
  if (selected.length < targetCount) {
    for (const q of shuffleArray(uniquePool, rng)) {
      if (!selectedIds.has(q.id)) {
        selected.push(q);
        selectedIds.add(q.id);
        if (selected.length >= targetCount) break;
      }
    }
  }

  return selected;
}

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  foundational: 'أساسي',
  intermediate: 'متوسط',
  advanced: 'متقدم / تحليلي',
};
