import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import type {
  DashboardSummary,
  ExamAttempt,
  ExamConfig,
  ExamResultQuestionReview,
  LearningEvent,
  MistakeItem,
  PracticeFeedbackResponse,
  PublicQuestion,
  Question,
  QuestionAttempt,
  TopicMasteryRecord,
  UserProfile,
} from '../shared/types';
import { learningEventAdapter } from './adapters/mada';
import {
  evaluateEssayWithAi,
  generateQuestionDraftForReview,
  generateSourceBoundedExplanation,
  isAiAvailable,
} from './ai';
import { normalizeArabic, tokenJaccardSimilarity } from './domain/arabic';
import {
  computeTopicMastery,
  evaluateEssayWithRubric,
  evaluateObjectiveAnswer,
  selectBalancedExamQuestions,
  shuffleArray,
} from './domain/scoring';
import { store } from './store';

interface AuthedRequest extends Request {
  user?: UserProfile;
  rawToken?: string;
}

// Lightweight in-memory rate limiter for auth / AI / submission endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      return res.status(429).json({ error: 'تم تجاوز الحد المسموح من الطلبات مؤقتاً. حاول بعد قليل.' });
    }
    bucket.count++;
    next();
  };
}

function extractBearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (typeof header === 'string' && header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return undefined;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  const user = store.resolveSession(token);
  if (!user) {
    return res.status(401).json({ error: 'يجب تسجيل الدخول للوصول إلى هذا المورد.' });
  }
  req.user = user;
  req.rawToken = token;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const token = extractBearer(req);
  const user = store.resolveSession(token);
  if (!user || user.role !== 'admin') {
    return res.status(403).json({ error: 'صلاحيات مدير المحتوى مطلوبة لإجراء هذه العملية.' });
  }
  req.user = user;
  req.rawToken = token;
  next();
}

/**
 * Strip answer keys, explanations, misconception hints, and rubric keywords
 * before returning any question to the client.
 */
function toPublicQuestion(
  q: Question,
  userId?: string,
  includeStatus = false
): PublicQuestion {
  const pub: PublicQuestion = {
    id: q.id,
    curriculumId: q.curriculumId,
    unitId: q.unitId,
    lessonId: q.lessonId,
    topicId: q.topicId,
    orderInLesson: q.orderInLesson,
    type: q.type,
    prompt: q.prompt,
    sourceContext: q.sourceContext,
    options: q.options?.map((o) => ({ id: o.id, text: o.text })),
    chronologyItems: q.chronologyItems ? shuffleArray(q.chronologyItems) : undefined,
    matchingLeft: q.matchingPairs?.map((p) => ({ id: p.id, prompt: p.prompt })),
    matchingRight: q.matchingPairs ? shuffleArray(q.matchingPairs.map((p) => p.match)) : undefined,
    difficulty: q.difficulty,
    skill: q.skill,
    sourceClassification: q.sourceClassification,
    sourceDocumentId: q.sourceDocumentId,
    sourcePageRef: q.sourcePageRef,
    answerProvenance: q.answerProvenance,
    verificationStatus: q.verificationStatus,
    publicationStatus: q.publicationStatus,
    isOriginalUserPdf: q.isOriginalUserPdf,
  };

  if (includeStatus && userId) {
    const userAttempts = store.state.attempts.filter(
      (a) => a.userId === userId && a.questionId === q.id
    );
    const last = userAttempts[userAttempts.length - 1];
    const bookmarked = store.state.bookmarks.some(
      (b) => b.userId === userId && b.questionId === q.id
    );
    const wrongCount = userAttempts.filter((a) => a.isCorrect === false).length;
    const recentCorrectCount = userAttempts
      .slice(-2)
      .filter((a) => a.isCorrect === true && !a.hintUsed).length;
    pub.userStatus = {
      answered: userAttempts.length > 0,
      lastCorrect: last ? last.isCorrect : null,
      attemptCount: userAttempts.length,
      bookmarked,
      needsRevision: wrongCount > 0 && recentCorrectCount < 2,
    };
  }
  return pub;
}

function getAllLessonsFlat() {
  return store.state.curriculum.units.flatMap((u) =>
    u.lessons.map((l) => ({ unit: u, lesson: l }))
  );
}

function getQuestionMap(): Map<string, Question> {
  return new Map(store.state.questions.map((q) => [q.id, q]));
}

async function emitLearningEvent(
  userId: string,
  eventType: LearningEvent['eventType'],
  payload: Record<string, unknown>
) {
  const event: LearningEvent = {
    id: `evt-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    eventType,
    payload,
    forwardedToMada: false,
    createdAt: new Date().toISOString(),
  };
  const result = await learningEventAdapter.emit(event);
  event.forwardedToMada = result.forwarded;
  store.state.learningEvents.unshift(event);
  if (store.state.learningEvents.length > 1000) {
    store.state.learningEvents = store.state.learningEvents.slice(0, 1000);
  }
}

export function buildApiRouter(): Router {
  const router = Router();

  // =========================================================
  // Health & Adapter Info (no secrets exposed)
  // =========================================================
  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      module: 'mada-history-question-first',
      aiAvailable: isAiAvailable(),
      madaIntegrationMode: learningEventAdapter.mode,
      adminClaimed: store.isAdminClaimed(),
      adminEnvConfigured: store.isAdminEnvConfigured(),
    });
  });

  // =========================================================
  // Auth Endpoints (server-verified Bearer tokens in memory)
  // =========================================================
  router.get('/auth/admin-status', (_req, res) => {
    res.json({
      claimed: store.isAdminClaimed(),
      envConfigured: store.isAdminEnvConfigured(),
    });
  });

  router.post('/auth/demo-student', rateLimit(30, 60_000), (_req, res) => {
    const demo = store.state.users.find((u) => u.id === 'demo-student-1');
    if (!demo) {
      return res.status(500).json({ error: 'تعذر تهيئة حساب الطالب التجريبي.' });
    }
    const token = store.createSession(demo.id, 'student', 48);
    const { passwordHash: _, ...profile } = demo;
    res.json({ token, user: profile });
  });

  router.post('/auth/admin/claim', rateLimit(10, 60_000), (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6) {
      return res.status(400).json({ error: 'يجب أن تتكون كلمة مرور الإدارة من 6 أحرف على الأقل.' });
    }
    if (store.isAdminClaimed()) {
      return res.status(409).json({ error: 'تم إعداد كلمة مرور الإدارة مسبقاً.' });
    }
    store.claimAdminPasscode(passcode);
    const token = store.createSession('admin-1', 'admin', 12);
    const admin = store.state.users.find((u) => u.id === 'admin-1')!;
    const { passwordHash: _, ...profile } = admin;
    res.json({ token, user: profile });
  });

  router.post('/auth/admin/login', rateLimit(10, 60_000), (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      return res.status(400).json({ error: 'أدخل كلمة مرور الإدارة.' });
    }
    if (!store.isAdminClaimed()) {
      return res.status(409).json({ error: 'لم يتم تعيين كلمة مرور الإدارة بعد. استخدم نموذج الإعداد الأولي.' });
    }
    if (!store.verifyAdminPasscode(passcode)) {
      return res.status(401).json({ error: 'كلمة مرور الإدارة غير صحيحة.' });
    }
    const token = store.createSession('admin-1', 'admin', 12);
    const admin = store.state.users.find((u) => u.id === 'admin-1')!;
    const { passwordHash: _, ...profile } = admin;
    res.json({ token, user: profile });
  });

  router.post('/auth/logout', (req: AuthedRequest, res) => {
    const token = extractBearer(req);
    store.revokeSession(token);
    res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  // =========================================================
  // Curriculum & Dashboard (student-scoped, zero fake stats)
  // =========================================================
  router.get('/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const publishedQuestions = store.state.questions.filter((q) => q.publicationStatus === 'published');
    const qMap = getQuestionMap();
    const userAttempts = store.state.attempts.filter((a) => a.userId === userId);
    const objectiveAttempts = userAttempts.filter((a) => a.isCorrect !== null);
    const objectiveCorrect = objectiveAttempts.filter((a) => a.isCorrect === true);
    const uniqueAnswered = new Set(userAttempts.map((a) => a.questionId));
    const overallAccuracyPercent =
      objectiveAttempts.length > 0
        ? Math.round((objectiveCorrect.length / objectiveAttempts.length) * 100)
        : 0;

    // Topic mastery computation
    const topicMasteries = new Map<string, TopicMasteryRecord>();
    const allLessons = getAllLessonsFlat();
    for (const { unit, lesson } of allLessons) {
      for (const topic of lesson.topics) {
        const m = computeTopicMastery(topic.id, lesson.id, unit.id, userAttempts, qMap);
        topicMasteries.set(topic.id, m);
      }
    }

    let masteredLessonsCount = 0;
    const lessonsInProgress: DashboardSummary['lessonsInProgress'] = [];
    for (const { unit, lesson } of allLessons) {
      const lessonQs = publishedQuestions.filter((q) => q.lessonId === lesson.id);
      const answeredInLesson = lessonQs.filter((q) => uniqueAnswered.has(q.id)).length;
      const lessonObj = objectiveAttempts.filter((a) => a.lessonId === lesson.id);
      const lessonCorrect = lessonObj.filter((a) => a.isCorrect === true).length;
      const accuracy = lessonObj.length > 0 ? Math.round((lessonCorrect / lessonObj.length) * 100) : 0;
      const topicMs = lesson.topics.map((t) => topicMasteries.get(t.id)).filter(Boolean) as TopicMasteryRecord[];
      const allMastered = topicMs.length > 0 && topicMs.every((m) => m.masteryLevel === 'mastered');
      if (allMastered) masteredLessonsCount++;
      if (answeredInLesson > 0) {
        lessonsInProgress.push({
          lessonId: lesson.id,
          unitId: unit.id,
          title: lesson.title,
          answered: answeredInLesson,
          total: lessonQs.length,
          accuracyPercent: accuracy,
          masteryState: allMastered ? 'mastered' : accuracy >= 75 ? 'practicing' : 'needs_revision',
        });
      }
    }

    // Open mistakes (not yet proven mastered with 2 independent correct attempts after wrong)
    const mistakesOpenCount = buildMistakesList(userId).filter((m) => !m.cleared).length;
    const bookmarksCount = store.state.bookmarks.filter((b) => b.userId === userId).length;
    const nowMs = Date.now();
    const dueRevisionCount = Array.from(topicMasteries.values()).filter(
      (m) => m.nextReviewAt && new Date(m.nextReviewAt).getTime() <= nowMs
    ).length;

    const unitsSummary = store.state.curriculum.units.map((u) => {
      const unitQs = publishedQuestions.filter((q) => q.unitId === u.id);
      const unitAnswered = unitQs.filter((q) => uniqueAnswered.has(q.id)).length;
      const unitObj = objectiveAttempts.filter((a) => a.unitId === u.id);
      const unitCorrect = unitObj.filter((a) => a.isCorrect === true).length;
      const completedLessons = u.lessons.filter((l) => {
        const ms = l.topics.map((t) => topicMasteries.get(t.id)).filter(Boolean) as TopicMasteryRecord[];
        return ms.length > 0 && ms.every((m) => m.masteryLevel === 'mastered');
      }).length;
      return {
        id: u.id,
        order: u.order,
        title: u.title,
        totalLessons: u.lessons.length,
        completedLessons,
        totalQuestions: unitQs.length,
        answeredQuestions: unitAnswered,
        accuracyPercent: unitObj.length > 0 ? Math.round((unitCorrect / unitObj.length) * 100) : 0,
      };
    });

    const weakTopics = Array.from(topicMasteries.values())
      .filter((m) => m.attemptsCount > 0 && m.accuracyPercent < 75)
      .sort((a, b) => a.accuracyPercent - b.accuracyPercent)
      .slice(0, 4)
      .map((m) => {
        const found = allLessons.find((x) => x.lesson.id === m.lessonId);
        const topic = found?.lesson.topics.find((t) => t.id === m.topicId);
        return {
          topicId: m.topicId,
          topicTitle: topic?.title ?? m.topicId,
          lessonId: m.lessonId,
          lessonTitle: found?.lesson.title ?? m.lessonId,
          accuracyPercent: m.accuracyPercent,
          attemptsCount: m.attemptsCount,
        };
      });

    // Recommended next action
    let recommendedNext: DashboardSummary['recommendedNext'];
    if (mistakesOpenCount >= 2) {
      recommendedNext = {
        actionType: 'review_mistakes',
        title: 'مراجعة دفتر الأخطاء',
        description: `لديك ${mistakesOpenCount} أسئلة تحتاج إلى إثبات إتقان عبر محاولات مستقلة.`,
      };
    } else if (lessonsInProgress.length > 0) {
      const nextL = lessonsInProgress.find((l) => l.answered < l.total) ?? lessonsInProgress[0];
      recommendedNext = {
        actionType: 'continue_lesson',
        title: `متابعة: ${nextL.title}`,
        description: `أجبت عن ${nextL.answered} من ${nextL.total} سؤالاً بدقة ${nextL.accuracyPercent}%.`,
        targetId: nextL.lessonId,
      };
    } else {
      const firstLesson = allLessons[0].lesson;
      recommendedNext = {
        actionType: 'start_lesson',
        title: `ابدأ بالدرس الأول: ${firstLesson.title}`,
        description: 'تعلّم بالإجابة المباشرة عن الأسئلة مع التفسير الفوري وربط كل سؤال بمصدره.',
        targetId: firstLesson.id,
      };
    }

    const recentSessions: DashboardSummary['recentSessions'] = [
      ...store.state.practiceSessions
        .filter((s) => s.userId === userId)
        .slice(-4)
        .reverse()
        .map((s) => {
          const lessonTitle = s.lessonId
            ? allLessons.find((x) => x.lesson.id === s.lessonId)?.lesson.title ?? 'جلسة تدريب'
            : s.mode === 'mistakes'
              ? 'مراجعة دفتر الأخطاء'
              : 'جلسة مراجعة ذكية';
          return {
            id: s.id,
            label: lessonTitle,
            date: s.updatedAt,
            answeredCount: s.answeredIds.length,
            totalCount: s.questionIds.length,
            kind: 'practice' as const,
          };
        }),
      ...store.state.examAttempts
        .filter((e) => e.userId === userId && e.status === 'submitted')
        .slice(-3)
        .reverse()
        .map((e) => ({
          id: e.id,
          label: e.title,
          date: e.submittedAt || e.startedAt,
          answeredCount: Object.keys(e.answers).length,
          totalCount: e.questionIds.length,
          kind: 'exam' as const,
        })),
    ].slice(0, 6);

    const summary: DashboardSummary = {
      user: req.user!,
      curriculumTitle: store.state.curriculum.title,
      totalQuestions: publishedQuestions.length,
      totalOriginalQuestions: publishedQuestions.filter((q) => q.isOriginalUserPdf).length,
      totalAdditionalQuestions: publishedQuestions.filter((q) => q.sourceClassification === 'derived_supplementary' || q.sourceClassification === 'ai_generated').length,
      totalAssessmentQuestions: publishedQuestions.filter((q) => q.sourceClassification === 'moe_assessment_book').length,
      answeredUniqueCount: uniqueAnswered.size,
      totalAttemptsCount: userAttempts.length,
      overallAccuracyPercent,
      masteredLessonsCount,
      totalLessonsCount: allLessons.length,
      mistakesOpenCount,
      bookmarksCount,
      dueRevisionCount,
      units: unitsSummary,
      lessonsInProgress: lessonsInProgress.slice(0, 4),
      weakTopics,
      recommendedNext,
      recentSessions,
      aiAvailable: isAiAvailable(),
      madaIntegrationMode: learningEventAdapter.mode,
    };
    res.json(summary);
  });

  router.get('/curriculum', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const publishedQuestions = store.state.questions.filter((q) => q.publicationStatus === 'published');
    const userAttempts = store.state.attempts.filter((a) => a.userId === userId);
    const uniqueAnswered = new Set(userAttempts.map((a) => a.questionId));
    const qMap = getQuestionMap();

    const units = store.state.curriculum.units.map((u) => ({
      ...u,
      lessons: u.lessons.map((l) => {
        const lQs = publishedQuestions.filter((q) => q.lessonId === l.id);
        const lObj = userAttempts.filter((a) => a.lessonId === l.id && a.isCorrect !== null);
        const lCorrect = lObj.filter((a) => a.isCorrect === true).length;
        const topicMs = l.topics.map((t) => computeTopicMastery(t.id, l.id, u.id, userAttempts, qMap));
        const masteredTopics = topicMs.filter((m) => m.masteryLevel === 'mastered').length;
        return {
          ...l,
          questionCount: lQs.length,
          originalQuestionCount: lQs.filter((q) => q.isOriginalUserPdf).length,
          answeredCount: lQs.filter((q) => uniqueAnswered.has(q.id)).length,
          accuracyPercent: lObj.length > 0 ? Math.round((lCorrect / lObj.length) * 100) : 0,
          masteredTopicsCount: masteredTopics,
          totalTopicsCount: l.topics.length,
          completionState:
            masteredTopics === l.topics.length && l.topics.length > 0
              ? 'mastered'
              : lQs.some((q) => uniqueAnswered.has(q.id))
                ? 'in_progress'
                : 'not_started',
        };
      }),
    }));

    res.json({
      curriculum: {
        ...store.state.curriculum,
        units,
      },
    });
  });

  router.get('/lessons/:lessonId', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const found = getAllLessonsFlat().find((x) => x.lesson.id === req.params.lessonId);
    if (!found) {
      return res.status(404).json({ error: 'الدرس غير موجود.' });
    }
    const { unit, lesson } = found;
    const qMap = getQuestionMap();
    const userAttempts = store.state.attempts.filter((a) => a.userId === userId && a.lessonId === lesson.id);
    const lQs = store.state.questions.filter((q) => q.lessonId === lesson.id && q.publicationStatus === 'published');
    const uniqueAnswered = new Set(userAttempts.map((a) => a.questionId));
    const obj = userAttempts.filter((a) => a.isCorrect !== null);
    const correct = obj.filter((a) => a.isCorrect === true).length;

    const countsByType: Record<string, number> = {};
    for (const q of lQs) {
      countsByType[q.type] = (countsByType[q.type] ?? 0) + 1;
    }

    const topicProgress = lesson.topics.map((t) => ({
      ...t,
      questionCount: lQs.filter((q) => q.topicId === t.id).length,
      mastery: computeTopicMastery(t.id, lesson.id, unit.id, userAttempts, qMap),
    }));

    res.json({
      unit: { id: unit.id, order: unit.order, title: unit.title },
      lesson: {
        ...lesson,
        topics: topicProgress,
      },
      stats: {
        totalQuestions: lQs.length,
        originalQuestions: lQs.filter((q) => q.isOriginalUserPdf).length,
        additionalQuestions: lQs.filter((q) => !q.isOriginalUserPdf).length,
        answeredUnique: lQs.filter((q) => uniqueAnswered.has(q.id)).length,
        accuracyPercent: obj.length > 0 ? Math.round((correct / obj.length) * 100) : 0,
        countsByType,
      },
      questionsPreview: lQs.map((q) => toPublicQuestion(q, userId, true)),
    });
  });

  // =========================================================
  // Question Bank (search & filter — never leaks answers)
  // =========================================================
  router.get('/questions', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const {
      unitId,
      lessonId,
      topicId,
      type,
      difficulty,
      source,
      status,
      search,
    } = req.query as Record<string, string | undefined>;

    let list = store.state.questions.filter((q) => q.publicationStatus === 'published');
    if (unitId) list = list.filter((q) => q.unitId === unitId);
    if (lessonId) list = list.filter((q) => q.lessonId === lessonId);
    if (topicId) list = list.filter((q) => q.topicId === topicId);
    if (type) list = list.filter((q) => q.type === type);
    if (difficulty) list = list.filter((q) => q.difficulty === difficulty);
    if (source === 'original') list = list.filter((q) => q.isOriginalUserPdf);
    if (source === 'additional') list = list.filter((q) => !q.isOriginalUserPdf);
    if (source === 'assessment') list = list.filter((q) => q.sourceClassification === 'moe_assessment_book');
    if (search && search.trim()) {
      const needle = normalizeArabic(search.trim());
      list = list.filter((q) => normalizeArabic(q.prompt).includes(needle));
    }

    let mapped = list.map((q) => toPublicQuestion(q, userId, true));
    if (status === 'answered') mapped = mapped.filter((q) => q.userStatus?.answered);
    if (status === 'unanswered') mapped = mapped.filter((q) => !q.userStatus?.answered);
    if (status === 'correct') mapped = mapped.filter((q) => q.userStatus?.lastCorrect === true);
    if (status === 'incorrect') mapped = mapped.filter((q) => q.userStatus?.lastCorrect === false);
    if (status === 'bookmarked') mapped = mapped.filter((q) => q.userStatus?.bookmarked);
    if (status === 'needs_revision') mapped = mapped.filter((q) => q.userStatus?.needsRevision);

    res.json({
      total: mapped.length,
      questions: mapped,
    });
  });

  router.get('/questions/:id', requireAuth, (req: AuthedRequest, res) => {
    const q = store.state.questions.find((x) => x.id === req.params.id && x.publicationStatus === 'published');
    if (!q) return res.status(404).json({ error: 'السؤال غير موجود.' });
    res.json({ question: toPublicQuestion(q, req.user!.id, true) });
  });

  router.get('/questions/:id/hint', requireAuth, (req: AuthedRequest, res) => {
    const q = store.state.questions.find((x) => x.id === req.params.id && x.publicationStatus === 'published');
    if (!q) return res.status(404).json({ error: 'السؤال غير موجود.' });
    res.json({ hint: q.hint, questionId: q.id });
  });

  // =========================================================
  // Practice Session & Submission (Question-First Immediate Feedback)
  // =========================================================
  router.post('/practice/sessions', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const { lessonId, unitId, mode = 'lesson', topicId, onlyUnanswered } = req.body ?? {};
    const published = store.state.questions.filter((q) => q.publicationStatus === 'published');

    let pool: Question[] = [];
    if (mode === 'mistakes') {
      const mistakeIds = new Set(buildMistakesList(userId).filter((m) => !m.cleared).map((m) => m.question.id));
      pool = published.filter((q) => mistakeIds.has(q.id));
    } else if (mode === 'bookmarks') {
      const bmIds = new Set(store.state.bookmarks.filter((b) => b.userId === userId).map((b) => b.questionId));
      pool = published.filter((q) => bmIds.has(q.id));
    } else if (mode === 'revision') {
      const userAttempts = store.state.attempts.filter((a) => a.userId === userId);
      const qMap = getQuestionMap();
      const dueTopics = new Set<string>();
      for (const { unit, lesson } of getAllLessonsFlat()) {
        for (const t of lesson.topics) {
          const m = computeTopicMastery(t.id, lesson.id, unit.id, userAttempts, qMap);
          if (m.masteryLevel === 'needs_revision' || (m.nextReviewAt && new Date(m.nextReviewAt).getTime() <= Date.now())) {
            dueTopics.add(t.id);
          }
        }
      }
      // Prefer different questions testing weak/due topics
      pool = published.filter((q) => dueTopics.has(q.topicId));
      if (pool.length === 0) {
        pool = published.slice(0, 10);
      }
      pool = shuffleArray(pool).slice(0, 12);
    } else if (topicId) {
      pool = published.filter((q) => q.topicId === topicId);
    } else if (lessonId) {
      pool = published.filter((q) => q.lessonId === lessonId);
    } else if (unitId) {
      pool = published.filter((q) => q.unitId === unitId);
    } else {
      pool = published.slice(0, 15);
    }

    if (onlyUnanswered) {
      const answered = new Set(store.state.attempts.filter((a) => a.userId === userId).map((a) => a.questionId));
      const unanswered = pool.filter((q) => !answered.has(q.id));
      if (unanswered.length > 0) pool = unanswered;
    }

    // Order original lesson questions smoothly first (1..14) then additional items
    if (mode === 'lesson') {
      pool.sort((a, b) => {
        const ao = a.isOriginalUserPdf ? 0 : 1;
        const bo = b.isOriginalUserPdf ? 0 : 1;
        if (ao !== bo) return ao - bo;
        return (a.orderInLesson ?? 999) - (b.orderInLesson ?? 999);
      });
    }

    if (pool.length === 0) {
      return res.status(400).json({ error: 'لا توجد أسئلة متاحة لهذه الجلسة حالياً.' });
    }

    const now = new Date().toISOString();
    const session = {
      id: `ps-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      lessonId,
      unitId,
      mode,
      questionIds: pool.map((q) => q.id),
      currentIndex: 0,
      answeredIds: [],
      startedAt: now,
      updatedAt: now,
    };
    store.state.practiceSessions.push(session);
    store.save();

    res.json({
      session,
      questions: pool.map((q) => toPublicQuestion(q, userId, true)),
    });
  });

  router.get('/practice/sessions/:sessionId', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const session = store.state.practiceSessions.find((s) => s.id === req.params.sessionId);
    if (!session) return res.status(404).json({ error: 'الجلسة غير موجودة.' });
    if (session.userId !== userId && req.user!.role !== 'admin') {
      return res.status(403).json({ error: 'غير مصرح بالوصول إلى جلسة طالب آخر.' });
    }
    const qMap = getQuestionMap();
    const questions = session.questionIds
      .map((id) => qMap.get(id))
      .filter((q): q is Question => Boolean(q))
      .map((q) => toPublicQuestion(q, userId, true));
    res.json({ session, questions });
  });

  router.post('/practice/submit', requireAuth, rateLimit(60, 60_000), async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const {
      questionId,
      studentAnswer,
      hintUsed = false,
      timeSpentSeconds = 0,
      sessionId,
      context = 'practice',
      useAiFeedback = false,
    } = req.body ?? {};

    const question = store.state.questions.find((q) => q.id === questionId && q.publicationStatus === 'published');
    if (!question) {
      return res.status(404).json({ error: 'السؤال غير موجود.' });
    }

    const prevAttempts = store.state.attempts.filter(
      (a) => a.userId === userId && a.questionId === question.id
    );
    const attemptNumber = prevAttempts.length + 1;

    const evalObj = evaluateObjectiveAnswer(question, studentAnswer);
    let formativeEvaluation;
    if (question.type === 'essay') {
      const text = String(studentAnswer ?? '');
      if (useAiFeedback && isAiAvailable()) {
        formativeEvaluation = (await evaluateEssayWithAi(question, text)) ?? evaluateEssayWithRubric(question, text);
      } else {
        formativeEvaluation = evaluateEssayWithRubric(question, text);
      }
    }

    const attempt: QuestionAttempt = {
      id: `att-${crypto.randomUUID().slice(0, 10)}`,
      userId,
      questionId: question.id,
      lessonId: question.lessonId,
      unitId: question.unitId,
      topicId: question.topicId,
      context: context === 'mistakes_retry' || context === 'revision' ? context : 'practice',
      studentAnswer: studentAnswer ?? '',
      isCorrect: evalObj.isCorrect,
      hintUsed: Boolean(hintUsed),
      explanationViewed: true,
      timeSpentSeconds: Math.max(0, Math.min(3600, Number(timeSpentSeconds) || 0)),
      attemptNumber,
      formativeFeedback: formativeEvaluation,
      createdAt: new Date().toISOString(),
    };
    store.state.attempts.push(attempt);

    // Update session progress if attached
    if (sessionId) {
      const session = store.state.practiceSessions.find((s) => s.id === sessionId && s.userId === userId);
      if (session) {
        if (!session.answeredIds.includes(question.id)) {
          session.answeredIds.push(question.id);
        }
        const idx = session.questionIds.indexOf(question.id);
        if (idx >= 0) session.currentIndex = Math.min(session.questionIds.length - 1, idx + 1);
        session.updatedAt = new Date().toISOString();
        if (session.answeredIds.length >= session.questionIds.length) {
          session.completedAt = session.updatedAt;
          await emitLearningEvent(
            userId,
            session.mode === 'revision' ? 'revision_session_completed' : 'lesson_practice_completed',
            { sessionId: session.id, lessonId: session.lessonId, total: session.questionIds.length }
          );
        }
      }
    }

    await emitLearningEvent(userId, 'question_answered', {
      questionId: question.id,
      lessonId: question.lessonId,
      isCorrect: evalObj.isCorrect,
      hintUsed: Boolean(hintUsed),
    });

    const userAttempts = store.state.attempts.filter((a) => a.userId === userId);
    const qMap = getQuestionMap();
    const updatedMastery = computeTopicMastery(
      question.topicId,
      question.lessonId,
      question.unitId,
      userAttempts,
      qMap
    );

    // Find a misconception note if MCQ wrong choice has one
    let misconceptionNote: string | undefined;
    if (evalObj.isCorrect === false) {
      if (question.type === 'mcq' && question.options) {
        const picked = question.options.find((o) => o.id === String(studentAnswer));
        misconceptionNote = picked?.misconception;
      } else {
        misconceptionNote = question.misconceptionSummary;
      }
    }

    // Find another distinct question testing the same concept/topic
    const similar = store.state.questions.find(
      (q) =>
        q.id !== question.id &&
        q.publicationStatus === 'published' &&
        q.topicId === question.topicId &&
        q.type !== 'essay'
    );

    const srcDoc = store.state.sources.find((s) => s.id === question.sourceDocumentId);
    store.save();

    const response: PracticeFeedbackResponse = {
      attempt,
      isCorrect: evalObj.isCorrect,
      correctAnswer: question.correctAnswer,
      explanation: question.explanation,
      conceptNote: question.conceptNote,
      reinforcementNote: question.reinforcementNote,
      misconceptionNote,
      modelAnswerOutline: question.modelAnswerOutline,
      rubric: question.rubric,
      formativeEvaluation,
      sourcePageRef: question.sourcePageRef,
      sourceDocumentTitle: srcDoc?.title ?? 'الملف التكميلي المرفق',
      answerProvenance: question.answerProvenance,
      needsReview: question.verificationStatus === 'conflict_flagged' || Boolean(evalObj.uncertain),
      updatedMastery,
      similarQuestionId: similar?.id,
    };

    res.json(response);
  });

  // Optional Gemini explanation grounded in approved lesson facts
  router.post('/ai/explain', requireAuth, rateLimit(15, 60_000), async (req: AuthedRequest, res) => {
    const { questionId, studentAnswer } = req.body ?? {};
    const question = store.state.questions.find((q) => q.id === questionId);
    if (!question) return res.status(404).json({ error: 'السؤال غير موجود.' });
    const found = getAllLessonsFlat().find((x) => x.lesson.id === question.lessonId);
    if (!found) return res.status(404).json({ error: 'الدرس غير موجود.' });

    if (!isAiAvailable()) {
      return res.status(503).json({
        error: 'خدمة الشرح الذكي (Gemini) غير مفعلة حالياً؛ يمكنك الاعتماد على الشرح المعتمد المرفق بالسؤال.',
        aiAvailable: false,
      });
    }
    const result = await generateSourceBoundedExplanation(question, found.lesson, String(studentAnswer ?? ''));
    if (!result) {
      return res.status(502).json({ error: 'تعذر توليد شرح إضافي حالياً. حاول مرة أخرى لاحقاً.' });
    }
    res.json(result);
  });

  // =========================================================
  // Mistakes Notebook & Bookmarks
  // =========================================================
  function buildMistakesList(userId: string): MistakeItem[] {
    const userAttempts = store.state.attempts
      .filter((a) => a.userId === userId && a.isCorrect !== null)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    const qMap = getQuestionMap();
    const allLessons = getAllLessonsFlat();

    const byQ = new Map<string, QuestionAttempt[]>();
    for (const a of userAttempts) {
      const arr = byQ.get(a.questionId) ?? [];
      arr.push(a);
      byQ.set(a.questionId, arr);
    }

    const items: MistakeItem[] = [];
    for (const [qId, list] of byQ.entries()) {
      const wrongs = list.filter((a) => a.isCorrect === false);
      if (wrongs.length === 0) continue;
      const q = qMap.get(qId);
      if (!q) continue;
      const lastWrong = wrongs[wrongs.length - 1];
      const subsequentCorrect = list.filter(
        (a) => new Date(a.createdAt).getTime() > new Date(lastWrong.createdAt).getTime() && a.isCorrect === true && !a.hintUsed
      );
      const found = allLessons.find((x) => x.lesson.id === q.lessonId);
      const topic = found?.lesson.topics.find((t) => t.id === q.topicId);
      items.push({
        question: toPublicQuestion(q, userId, true),
        lastWrongAt: lastWrong.createdAt,
        wrongCount: wrongs.length,
        subsequentCorrectCount: subsequentCorrect.length,
        cleared: subsequentCorrect.length >= 2, // Must prove mastery twice independently
        lessonTitle: found?.lesson.title ?? q.lessonId,
        unitTitle: found?.unit.title ?? q.unitId,
        topicTitle: topic?.title ?? q.topicId,
        explanation: q.explanation,
        sourcePageRef: q.sourcePageRef,
        lastStudentAnswer: lastWrong.studentAnswer,
      });
    }
    return items.sort((a, b) => new Date(b.lastWrongAt).getTime() - new Date(a.lastWrongAt).getTime());
  }

  router.get('/mistakes', requireAuth, (req: AuthedRequest, res) => {
    const items = buildMistakesList(req.user!.id);
    res.json({
      openCount: items.filter((i) => !i.cleared).length,
      clearedCount: items.filter((i) => i.cleared).length,
      items,
    });
  });

  router.get('/bookmarks', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const bms = store.state.bookmarks.filter((b) => b.userId === userId);
    const qMap = getQuestionMap();
    const items = bms
      .map((b) => {
        const q = qMap.get(b.questionId);
        if (!q) return null;
        return {
          createdAt: b.createdAt,
          question: toPublicQuestion(q, userId, true),
        };
      })
      .filter(Boolean);
    res.json({ items });
  });

  router.post('/bookmarks/toggle', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const questionId = typeof req.body?.questionId === 'string' ? req.body.questionId : '';
    const exists = store.state.questions.some((q) => q.id === questionId);
    if (!exists) return res.status(404).json({ error: 'السؤال غير موجود.' });

    const idx = store.state.bookmarks.findIndex(
      (b) => b.userId === userId && b.questionId === questionId
    );
    let bookmarked = false;
    if (idx >= 0) {
      store.state.bookmarks.splice(idx, 1);
    } else {
      store.state.bookmarks.push({ userId, questionId, createdAt: new Date().toISOString() });
      bookmarked = true;
    }
    store.save();
    res.json({ questionId, bookmarked });
  });

  // =========================================================
  // Examination Engine (No early answer leaks, server-authoritative timer & scoring)
  // =========================================================
  router.get('/exams/templates', requireAuth, (_req, res) => {
    res.json({ templates: store.state.examTemplates });
  });

  router.get('/exams/attempts', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const attempts = store.state.examAttempts
      .filter((e) => e.userId === userId)
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
      .map((e) => ({
        id: e.id,
        title: e.title,
        examType: e.examType,
        questionCount: e.questionIds.length,
        answeredCount: Object.keys(e.answers).length,
        status: e.status,
        startedAt: e.startedAt,
        expiresAt: e.expiresAt,
        submittedAt: e.submittedAt,
        objectiveScorePercent: e.result?.objectiveScorePercent ?? null,
      }));
    res.json({ attempts });
  });

  router.post('/exams/start', requireAuth, rateLimit(20, 60_000), (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const cfg = (req.body ?? {}) as Partial<ExamConfig>;
    const examType = cfg.examType || 'semester';
    const questionCount = Math.max(5, Math.min(60, Number(cfg.questionCount) || 15));
    const durationMinutes = Math.max(5, Math.min(180, Number(cfg.durationMinutes) || 25));

    // Formal exams include only verified/published questions (never unreviewed AI drafts)
    let pool = store.state.questions.filter(
      (q) => q.publicationStatus === 'published' && q.verificationStatus !== 'rejected'
    );

    if (cfg.unitIds && cfg.unitIds.length > 0) {
      pool = pool.filter((q) => cfg.unitIds!.includes(q.unitId));
    }
    if (cfg.lessonIds && cfg.lessonIds.length > 0) {
      pool = pool.filter((q) => cfg.lessonIds!.includes(q.lessonId));
    }
    if (cfg.types && cfg.types.length > 0) {
      pool = pool.filter((q) => cfg.types!.includes(q.type));
    }
    if (cfg.difficulties && cfg.difficulties.length > 0) {
      pool = pool.filter((q) => cfg.difficulties!.includes(q.difficulty));
    }
    if (cfg.includeEssays === false) {
      pool = pool.filter((q) => q.type !== 'essay');
    }
    if (examType === 'revision') {
      const mistakeIds = new Set(buildMistakesList(userId).filter((m) => !m.cleared).map((m) => m.question.id));
      const mPool = pool.filter((q) => mistakeIds.has(q.id));
      if (mPool.length >= 3) pool = mPool;
    }

    const activeUnits =
      cfg.unitIds && cfg.unitIds.length > 0
        ? cfg.unitIds
        : examType === 'semester' || examType === 'analytical'
          ? store.state.curriculum.units.map((u) => u.id)
          : Array.from(new Set(pool.map((q) => q.unitId)));

    const selected = selectBalancedExamQuestions(pool, activeUnits, questionCount);
    if (selected.length === 0) {
      return res.status(400).json({ error: 'لا توجد أسئلة مطابقة لمعايير الاختبار المختارة.' });
    }

    const now = Date.now();
    const title =
      cfg.title?.trim() ||
      (examType === 'semester'
        ? 'اختبار الفصل الدراسي الأول الشامل'
        : examType === 'unit'
          ? 'اختبار وحدة دراسية'
          : examType === 'lesson'
            ? 'اختبار درس'
            : examType === 'revision'
              ? 'اختبار مراجعة الأخطاء'
              : examType === 'analytical'
                ? 'اختبار تحليلي متقدم'
                : 'اختبار مخصص');

    const attempt: ExamAttempt = {
      id: `ex-${crypto.randomUUID().slice(0, 10)}`,
      userId,
      title,
      examType,
      config: {
        title,
        examType,
        unitIds: cfg.unitIds,
        lessonIds: cfg.lessonIds,
        types: cfg.types,
        difficulties: cfg.difficulties,
        questionCount: selected.length,
        durationMinutes,
        includeEssays: cfg.includeEssays !== false,
      },
      questionIds: selected.map((q) => q.id),
      answers: {},
      flaggedIds: [],
      status: 'in_progress',
      startedAt: new Date(now).toISOString(),
      expiresAt: new Date(now + durationMinutes * 60 * 1000).toISOString(),
    };
    store.state.examAttempts.push(attempt);
    store.save();

    res.json({
      attempt,
      questions: selected.map((q) => toPublicQuestion(q, userId, false)),
    });
  });

  router.get('/exams/attempts/:id', requireAuth, (req: AuthedRequest, res) => {
    const attempt = store.state.examAttempts.find((e) => e.id === req.params.id);
    if (!attempt) return res.status(404).json({ error: 'الاختبار غير موجود.' });
    if (attempt.userId !== req.user!.id && req.user!.role !== 'admin') {
      return res.status(403).json({ error: 'لا يمكنك الوصول إلى اختبار طالب آخر.' });
    }
    const qMap = getQuestionMap();
    const questions = attempt.questionIds
      .map((id) => qMap.get(id))
      .filter((q): q is Question => Boolean(q))
      .map((q) => toPublicQuestion(q, req.user!.id, false));

    res.json({
      attempt:
        attempt.status === 'submitted'
          ? attempt
          : { ...attempt, result: undefined }, // Never leak result prior to submit
      questions,
    });
  });

  router.patch('/exams/attempts/:id/answer', requireAuth, (req: AuthedRequest, res) => {
    const attempt = store.state.examAttempts.find((e) => e.id === req.params.id);
    if (!attempt) return res.status(404).json({ error: 'الاختبار غير موجود.' });
    if (attempt.userId !== req.user!.id) {
      return res.status(403).json({ error: 'غير مصرح بتعديل هذا الاختبار.' });
    }
    if (attempt.status !== 'in_progress') {
      return res.status(409).json({ error: 'تم تسليم هذا الاختبار بالفعل ولا يمكن تعديل إجاباته.' });
    }
    if (Date.now() > new Date(attempt.expiresAt).getTime() + 15_000) {
      return res.status(409).json({ error: 'انتهى وقت الاختبار المحدد.' });
    }

    const { questionId, answer, flagged } = req.body ?? {};
    if (typeof questionId === 'string' && attempt.questionIds.includes(questionId)) {
      if (answer !== undefined) {
        attempt.answers[questionId] = answer;
      }
      if (typeof flagged === 'boolean') {
        const set = new Set(attempt.flaggedIds);
        if (flagged) set.add(questionId);
        else set.delete(questionId);
        attempt.flaggedIds = Array.from(set);
      }
      store.save();
    }
    res.json({
      ok: true,
      answeredCount: Object.keys(attempt.answers).length,
      flaggedIds: attempt.flaggedIds,
    });
  });

  router.post('/exams/attempts/:id/submit', requireAuth, async (req: AuthedRequest, res) => {
    const attempt = store.state.examAttempts.find((e) => e.id === req.params.id);
    if (!attempt) return res.status(404).json({ error: 'الاختبار غير موجود.' });
    if (attempt.userId !== req.user!.id) {
      return res.status(403).json({ error: 'غير مصرح بتسليم هذا الاختبار.' });
    }
    if (attempt.status === 'submitted') {
      // Idempotent return of stored immutable result
      return res.json({ attempt });
    }

    // Never trust client-provided score; always grade strictly on the server
    const qMap = getQuestionMap();
    const submittedAt = new Date().toISOString();

    let objectiveTotal = 0;
    let objectiveCorrect = 0;
    let objectiveIncorrect = 0;
    let objectiveUnanswered = 0;
    let essayTotal = 0;
    let essayAnswered = 0;

    const unitStats = new Map<string, { total: number; correct: number }>();
    const typeStats = new Map<string, { total: number; correct: number }>();
    const lessonWrongCounts = new Map<string, number>();
    const reviews: ExamResultQuestionReview[] = [];

    for (const qId of attempt.questionIds) {
      const q = qMap.get(qId);
      if (!q) continue;
      const ans = attempt.answers[qId];
      const isUnanswered =
        ans === undefined ||
        ans === null ||
        (typeof ans === 'string' && !ans.trim()) ||
        (Array.isArray(ans) && ans.length === 0) ||
        (typeof ans === 'object' && !Array.isArray(ans) && Object.keys(ans).length === 0);

      let isCorrect: boolean | null = null;
      let formativeEvaluation;

      if (q.type === 'essay') {
        essayTotal++;
        if (!isUnanswered) {
          essayAnswered++;
          formativeEvaluation = evaluateEssayWithRubric(q, String(ans));
        }
      } else {
        objectiveTotal++;
        if (isUnanswered) {
          isCorrect = false;
          objectiveUnanswered++;
          lessonWrongCounts.set(q.lessonId, (lessonWrongCounts.get(q.lessonId) ?? 0) + 1);
        } else {
          const ev = evaluateObjectiveAnswer(q, ans);
          isCorrect = Boolean(ev.isCorrect);
          if (isCorrect) objectiveCorrect++;
          else {
            objectiveIncorrect++;
            lessonWrongCounts.set(q.lessonId, (lessonWrongCounts.get(q.lessonId) ?? 0) + 1);
          }
        }

        const uS = unitStats.get(q.unitId) ?? { total: 0, correct: 0 };
        uS.total++;
        if (isCorrect) uS.correct++;
        unitStats.set(q.unitId, uS);

        const tS = typeStats.get(q.type) ?? { total: 0, correct: 0 };
        tS.total++;
        if (isCorrect) tS.correct++;
        typeStats.set(q.type, tS);

        // Save attempt record for analytics/mistakes tracking
        store.state.attempts.push({
          id: `att-${crypto.randomUUID().slice(0, 10)}`,
          userId: attempt.userId,
          questionId: q.id,
          lessonId: q.lessonId,
          unitId: q.unitId,
          topicId: q.topicId,
          context: 'exam',
          examAttemptId: attempt.id,
          studentAnswer: isUnanswered ? '' : ans,
          isCorrect,
          hintUsed: false,
          explanationViewed: true,
          timeSpentSeconds: 0,
          attemptNumber:
            store.state.attempts.filter((a) => a.userId === attempt.userId && a.questionId === q.id).length + 1,
          createdAt: submittedAt,
        });
      }

      reviews.push({
        questionId: q.id,
        unitId: q.unitId,
        lessonId: q.lessonId,
        type: q.type,
        prompt: q.prompt,
        sourcePageRef: q.sourcePageRef,
        studentAnswer: isUnanswered ? null : ans,
        correctAnswer: q.correctAnswer,
        isCorrect,
        isUnanswered,
        explanation: q.explanation,
        modelAnswerOutline: q.modelAnswerOutline,
        formativeEvaluation,
      });
    }

    const objectiveScorePercent =
      objectiveTotal > 0 ? Math.round((objectiveCorrect / objectiveTotal) * 100) : 0;

    attempt.status = 'submitted';
    attempt.submittedAt = submittedAt;
    attempt.result = {
      objectiveTotal,
      objectiveCorrect,
      objectiveIncorrect,
      objectiveUnanswered,
      essayTotal,
      essayAnswered,
      objectiveScorePercent,
      byUnit: store.state.curriculum.units
        .filter((u) => unitStats.has(u.id))
        .map((u) => {
          const st = unitStats.get(u.id)!;
          return {
            unitId: u.id,
            unitTitle: u.title,
            total: st.total,
            correct: st.correct,
            percent: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
          };
        }),
      byType: Array.from(typeStats.entries()).map(([type, st]) => ({
        type: type as Question['type'],
        total: st.total,
        correct: st.correct,
        percent: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
      })),
      weakLessonIds: Array.from(lessonWrongCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([lId]) => lId),
      reviews,
    };

    await emitLearningEvent(
      attempt.userId,
      attempt.examType === 'semester' ? 'semester_exam_completed' : 'unit_exam_completed',
      {
        examAttemptId: attempt.id,
        objectiveScorePercent,
        objectiveTotal,
        objectiveCorrect,
      }
    );
    store.save();
    res.json({ attempt });
  });

  // =========================================================
  // Progress & Analytics (real computed data only)
  // =========================================================
  router.get('/progress', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const userAttempts = store.state.attempts.filter((a) => a.userId === userId);
    const objAttempts = userAttempts.filter((a) => a.isCorrect !== null);
    const qMap = getQuestionMap();
    const allLessons = getAllLessonsFlat();

    const byUnit = store.state.curriculum.units.map((u) => {
      const a = objAttempts.filter((x) => x.unitId === u.id);
      const correct = a.filter((x) => x.isCorrect === true).length;
      const independent = a.filter((x) => x.isCorrect === true && !x.hintUsed).length;
      return {
        unitId: u.id,
        title: u.title,
        attempts: a.length,
        correct,
        independentCorrect: independent,
        accuracyPercent: a.length > 0 ? Math.round((correct / a.length) * 100) : 0,
      };
    });

    const byLesson = allLessons.map(({ unit, lesson }) => {
      const a = objAttempts.filter((x) => x.lessonId === lesson.id);
      const correct = a.filter((x) => x.isCorrect === true).length;
      return {
        lessonId: lesson.id,
        unitId: unit.id,
        unitOrder: unit.order,
        title: lesson.title,
        attempts: a.length,
        correct,
        accuracyPercent: a.length > 0 ? Math.round((correct / a.length) * 100) : 0,
      };
    });

    const typeMap = new Map<string, { attempts: number; correct: number }>();
    for (const a of objAttempts) {
      const q = qMap.get(a.questionId);
      if (!q) continue;
      const cur = typeMap.get(q.type) ?? { attempts: 0, correct: 0 };
      cur.attempts++;
      if (a.isCorrect) cur.correct++;
      typeMap.set(q.type, cur);
    }
    const byType = Array.from(typeMap.entries()).map(([type, v]) => ({
      type,
      attempts: v.attempts,
      correct: v.correct,
      accuracyPercent: v.attempts > 0 ? Math.round((v.correct / v.attempts) * 100) : 0,
    }));

    const topicList = allLessons.flatMap(({ unit, lesson }) =>
      lesson.topics.map((t) => ({
        topicId: t.id,
        topicTitle: t.title,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        mastery: computeTopicMastery(t.id, lesson.id, unit.id, userAttempts, qMap),
      }))
    );

    res.json({
      totalAttempts: userAttempts.length,
      objectiveAttempts: objAttempts.length,
      hintedAttempts: userAttempts.filter((a) => a.hintUsed).length,
      overallAccuracyPercent:
        objAttempts.length > 0
          ? Math.round((objAttempts.filter((a) => a.isCorrect).length / objAttempts.length) * 100)
          : 0,
      byUnit,
      byLesson,
      byType,
      strongTopics: topicList
        .filter((t) => t.mastery.attemptsCount > 0 && t.mastery.accuracyPercent >= 75)
        .sort((a, b) => b.mastery.accuracyPercent - a.mastery.accuracyPercent)
        .slice(0, 6),
      weakTopics: topicList
        .filter((t) => t.mastery.attemptsCount > 0 && t.mastery.accuracyPercent < 75)
        .sort((a, b) => a.mastery.accuracyPercent - b.mastery.accuracyPercent)
        .slice(0, 6),
      recentEvents: store.state.learningEvents.filter((e) => e.userId === userId).slice(0, 12),
    });
  });

  // =========================================================
  // User Settings
  // =========================================================
  router.get('/settings', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      settings: store.state.settings[req.user!.id] ?? { theme: 'light', fontScale: 1, highContrast: false },
      madaIntegrationMode: learningEventAdapter.mode,
    });
  });

  router.put('/settings', requireAuth, (req: AuthedRequest, res) => {
    const { theme, fontScale, highContrast } = req.body ?? {};
    store.state.settings[req.user!.id] = {
      theme: theme === 'dark' ? 'dark' : 'light',
      fontScale: typeof fontScale === 'number' ? Math.max(0.9, Math.min(1.25, fontScale)) : 1,
      highContrast: Boolean(highContrast),
    };
    store.save();
    res.json({ settings: store.state.settings[req.user!.id] });
  });

  // =========================================================
  // Admin Endpoints (Role-Protected + Full Audit Log)
  // =========================================================
  router.get('/admin/overview', requireAdmin, (_req, res) => {
    const qs = store.state.questions;
    const allLessons = getAllLessonsFlat();
    const byLesson = allLessons.map(({ unit, lesson }) => {
      const lQs = qs.filter((q) => q.lessonId === lesson.id);
      const orig = lQs.filter((q) => q.isOriginalUserPdf);
      const extra = lQs.filter((q) => !q.isOriginalUserPdf && q.sourceClassification !== 'moe_assessment_book');
      const assess = lQs.filter((q) => q.sourceClassification === 'moe_assessment_book');
      return {
        unitId: unit.id,
        unitOrder: unit.order,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        originalCount: orig.length,
        additionalCount: extra.length,
        assessmentCount: assess.length,
        totalCount: lQs.length,
        needsReviewCount: lQs.filter((q) => q.verificationStatus === 'needs_review' || q.verificationStatus === 'conflict_flagged').length,
        mcqCount: lQs.filter((q) => q.type === 'mcq').length,
        tfCount: lQs.filter((q) => q.type === 'true_false').length,
        fillCount: lQs.filter((q) => q.type === 'fill_blank').length,
        essayCount: lQs.filter((q) => q.type === 'essay').length,
      };
    });

    // Near-duplicate check across published prompts
    const duplicateWarnings: Array<{ q1: string; q2: string; similarity: number; promptPreview: string }> = [];
    for (let i = 0; i < qs.length; i++) {
      for (let j = i + 1; j < qs.length; j++) {
        if (qs[i].lessonId !== qs[j].lessonId) continue;
        const sim = tokenJaccardSimilarity(qs[i].prompt, qs[j].prompt);
        if (sim >= 0.78) {
          duplicateWarnings.push({
            q1: qs[i].id,
            q2: qs[j].id,
            similarity: Math.round(sim * 100),
            promptPreview: qs[i].prompt.slice(0, 70),
          });
        }
      }
    }

    const attempts = store.state.attempts;
    const objAttempts = attempts.filter((a) => a.isCorrect !== null);

    res.json({
      importReport: {
        totalSources: store.state.sources.length,
        processedSources: store.state.sources.filter((s) => s.status === 'processed').length,
        awaitingUploadSources: store.state.sources.filter((s) => s.status === 'awaiting_upload').length,
        totalOriginalQuestions: qs.filter((q) => q.isOriginalUserPdf).length,
        targetOriginalQuestions: 168,
        totalAdditionalQuestions: qs.filter((q) => q.sourceClassification === 'derived_supplementary' || q.sourceClassification === 'ai_generated').length,
        totalAssessmentQuestions: qs.filter((q) => q.sourceClassification === 'moe_assessment_book').length,
        totalPublished: qs.filter((q) => q.publicationStatus === 'published').length,
        reviewQueueCount: qs.filter((q) => q.publicationStatus === 'review_queue').length,
        verifiedAnswersCount: qs.filter((q) => q.verificationStatus === 'verified').length,
        needsReviewCount: qs.filter((q) => q.verificationStatus === 'needs_review').length,
        conflictFlaggedCount: qs.filter((q) => q.verificationStatus === 'conflict_flagged').length,
        openConflictsCount: store.state.conflicts.filter((c) => c.status !== 'resolved').length,
        duplicateWarnings: duplicateWarnings.slice(0, 20),
        byLesson,
      },
      analytics: {
        activeLearners: new Set(attempts.map((a) => a.userId)).size,
        totalAttempts: attempts.length,
        overallAccuracyPercent:
          objAttempts.length > 0
            ? Math.round((objAttempts.filter((a) => a.isCorrect).length / objAttempts.length) * 100)
            : 0,
        submittedExamsCount: store.state.examAttempts.filter((e) => e.status === 'submitted').length,
      },
      sources: store.state.sources,
      conflicts: store.state.conflicts,
      aiAvailable: isAiAvailable(),
    });
  });

  router.get('/admin/questions', requireAdmin, (req, res) => {
    const { status, lessonId, source } = req.query as Record<string, string | undefined>;
    let list = [...store.state.questions];
    if (status === 'review_queue') list = list.filter((q) => q.publicationStatus === 'review_queue');
    else if (status === 'needs_review') list = list.filter((q) => q.verificationStatus === 'needs_review' || q.verificationStatus === 'conflict_flagged');
    else if (status === 'archived') list = list.filter((q) => q.publicationStatus === 'archived');
    if (lessonId) list = list.filter((q) => q.lessonId === lessonId);
    if (source === 'original') list = list.filter((q) => q.isOriginalUserPdf);
    res.json({ total: list.length, questions: list });
  });

  router.post('/admin/questions', requireAdmin, (req: AuthedRequest, res) => {
    const body = req.body ?? {};
    if (!body.prompt || !body.lessonId || !body.unitId || !body.type || body.correctAnswer === undefined) {
      return res.status(400).json({ error: 'حقول السؤال الأساسية مطلوبة (النص، الوحدة، الدرس، النوع، الإجابة الصحيحة).' });
    }
    const now = new Date().toISOString();
    const q: Question = {
      id: `adm-${crypto.randomUUID().slice(0, 8)}`,
      curriculumId: store.state.curriculum.id,
      unitId: String(body.unitId),
      lessonId: String(body.lessonId),
      topicId: String(body.topicId || `${body.lessonId}-t1`),
      type: body.type,
      prompt: String(body.prompt).trim(),
      originalText: String(body.prompt).trim(),
      options: Array.isArray(body.options) ? body.options : undefined,
      correctAnswer: body.correctAnswer,
      acceptedAnswers: Array.isArray(body.acceptedAnswers) ? body.acceptedAnswers : undefined,
      hint: String(body.hint || 'راجع المفهوم الأساسي للدرس.'),
      explanation: String(body.explanation || ''),
      conceptNote: String(body.conceptNote || ''),
      reinforcementNote: String(body.reinforcementNote || ''),
      difficulty: body.difficulty || 'intermediate',
      skill: body.skill || 'understanding',
      sourceClassification: body.sourceClassification || 'moe_assessment_book',
      sourceDocumentId: String(body.sourceDocumentId || 'src-user-supplementary'),
      sourcePageRef: String(body.sourcePageRef || 'إضافة إدارية'),
      answerProvenance: body.answerProvenance || 'human_verified',
      verificationStatus: body.verificationStatus || 'verified',
      publicationStatus: body.publicationStatus || 'published',
      isOriginalUserPdf: false,
      createdAt: now,
      updatedAt: now,
    };
    store.state.questions.push(q);
    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'QUESTION_CREATED',
      entityType: 'Question',
      entityId: q.id,
      summary: `إضافة سؤال جديد للدرس ${q.lessonId}`,
      after: { id: q.id, prompt: q.prompt },
    });
    store.save();
    res.status(201).json({ question: q });
  });

  router.patch('/admin/questions/:id', requireAdmin, (req: AuthedRequest, res) => {
    const q = store.state.questions.find((x) => x.id === req.params.id);
    if (!q) return res.status(404).json({ error: 'السؤال غير موجود.' });
    const before = { prompt: q.prompt, publicationStatus: q.publicationStatus, verificationStatus: q.verificationStatus };
    const allowed: Array<keyof Question> = [
      'prompt',
      'hint',
      'explanation',
      'conceptNote',
      'reinforcementNote',
      'correctAnswer',
      'acceptedAnswers',
      'difficulty',
      'verificationStatus',
      'publicationStatus',
      'sourcePageRef',
      'modelAnswerOutline',
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        (q as unknown as Record<string, unknown>)[key] = req.body[key];
      }
    }
    // Keep originalText immutable for imported source questions!
    q.updatedAt = new Date().toISOString();
    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'QUESTION_UPDATED',
      entityType: 'Question',
      entityId: q.id,
      summary: `تعديل بيانات السؤال ${q.id} (مع الحفاظ على النص الأصلي المستورد)`,
      before,
      after: { prompt: q.prompt, publicationStatus: q.publicationStatus, verificationStatus: q.verificationStatus },
    });
    store.save();
    res.json({ question: q });
  });

  router.post('/admin/ai/generate-draft', requireAdmin, rateLimit(10, 60_000), async (req: AuthedRequest, res) => {
    const { lessonId, topicId, skill = 'inference', difficulty = 'intermediate' } = req.body ?? {};
    const found = getAllLessonsFlat().find((x) => x.lesson.id === lessonId);
    if (!found) return res.status(404).json({ error: 'الدرس غير موجود.' });
    if (!isAiAvailable()) {
      return res.status(503).json({ error: 'مفتاح Gemini غير مهيأ على الخادم لتوليد مسودات الأسئلة.' });
    }
    const draft = await generateQuestionDraftForReview(found.lesson, topicId, skill, difficulty);
    if (!draft) {
      return res.status(502).json({ error: 'تعذر توليد مسودة سؤال الآن.' });
    }
    const now = new Date().toISOString();
    const q: Question = {
      id: `ai-${crypto.randomUUID().slice(0, 8)}`,
      curriculumId: store.state.curriculum.id,
      unitId: found.unit.id,
      lessonId: found.lesson.id,
      topicId: topicId || found.lesson.topics[0]?.id || `${found.lesson.id}-t1`,
      type: 'mcq',
      prompt: draft.prompt,
      originalText: draft.prompt,
      options: draft.options,
      correctAnswer: draft.correctAnswer,
      hint: draft.hint,
      explanation: draft.explanation,
      conceptNote: draft.conceptNote,
      reinforcementNote: draft.reinforcementNote,
      difficulty: difficulty as Question['difficulty'],
      skill: skill as Question['skill'],
      sourceClassification: 'ai_generated',
      sourceDocumentId: 'src-user-supplementary',
      sourcePageRef: `مسودة ذكية مرتبطة بـ ${found.lesson.sourcePages}`,
      answerProvenance: 'generated_suggestion_rubric',
      verificationStatus: 'needs_review',
      publicationStatus: 'review_queue', // ALWAYS enters review queue first!
      isOriginalUserPdf: false,
      needsReviewReason: 'سؤال مولَّد آلياً بانتظار المراجعة والتحقق البشري قبل النشر.',
      createdAt: now,
      updatedAt: now,
    };
    store.state.questions.push(q);
    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'AI_DRAFT_GENERATED',
      entityType: 'Question',
      entityId: q.id,
      summary: `توليد مسودة سؤال جديد في قائمة المراجعة للدرس ${found.lesson.title}`,
    });
    store.save();
    res.status(201).json({ question: q });
  });

  router.patch('/admin/conflicts/:id', requireAdmin, (req: AuthedRequest, res) => {
    const c = store.state.conflicts.find((x) => x.id === req.params.id);
    if (!c) return res.status(404).json({ error: 'التعارض غير موجود.' });
    if (req.body.status === 'resolved' || req.body.status === 'open' || req.body.status === 'deferred_until_moe_upload') {
      c.status = req.body.status;
    }
    if (typeof req.body.resolutionNote === 'string') {
      c.resolutionNote = req.body.resolutionNote;
    }
    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'CONFLICT_UPDATED',
      entityType: 'SourceConflict',
      entityId: c.id,
      summary: `تحديث حالة التعارض: ${c.title} → ${c.status}`,
    });
    store.save();
    res.json({ conflict: c });
  });

  router.get('/admin/export/questions.json', requireAdmin, (_req, res) => {
    res.setHeader('Content-Disposition', 'attachment; filename="mada-history-questions.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      curriculumId: store.state.curriculum.id,
      total: store.state.questions.length,
      questions: store.state.questions,
    });
  });

  router.get('/admin/export/questions.csv', requireAdmin, (_req, res) => {
    const escapeCsv = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const headers = ['id', 'unitId', 'lessonId', 'topicId', 'type', 'difficulty', 'skill', 'sourceClassification', 'sourcePageRef', 'verificationStatus', 'publicationStatus', 'prompt'];
    const rows = store.state.questions.map((q) =>
      headers.map((h) => escapeCsv((q as unknown as Record<string, unknown>)[h])).join(',')
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mada-history-questions.csv"');
    res.send(csv);
  });

  router.post('/admin/import/questions', requireAdmin, (req: AuthedRequest, res) => {
    const items = Array.isArray(req.body?.questions) ? req.body.questions : null;
    if (!items || items.length === 0) {
      return res.status(400).json({ error: 'أرسل مصفوفة questions غير فارغة بصيغة JSON.' });
    }
    const existingIds = new Set(store.state.questions.map((q) => q.id));
    const added: string[] = [];
    const errors: string[] = [];
    const now = new Date().toISOString();

    items.forEach((raw: Partial<Question>, idx: number) => {
      if (!raw.prompt || !raw.lessonId || !raw.unitId || !raw.type || raw.correctAnswer === undefined) {
        errors.push(`صف ${idx + 1}: حقول أساسية مفقودة`);
        return;
      }
      const id = raw.id && !existingIds.has(raw.id) ? raw.id : `imp-${crypto.randomUUID().slice(0, 8)}`;
      existingIds.add(id);
      store.state.questions.push({
        id,
        curriculumId: store.state.curriculum.id,
        unitId: raw.unitId,
        lessonId: raw.lessonId,
        topicId: raw.topicId || `${raw.lessonId}-t1`,
        type: raw.type,
        prompt: String(raw.prompt).trim(),
        originalText: String(raw.prompt).trim(),
        options: raw.options,
        correctAnswer: raw.correctAnswer,
        acceptedAnswers: raw.acceptedAnswers,
        hint: raw.hint || 'راجع الدرس.',
        explanation: raw.explanation || '',
        conceptNote: raw.conceptNote || '',
        reinforcementNote: raw.reinforcementNote || '',
        difficulty: raw.difficulty || 'intermediate',
        skill: raw.skill || 'recall',
        sourceClassification: raw.sourceClassification || 'moe_assessment_book',
        sourceDocumentId: raw.sourceDocumentId || 'src-moe-assessment-book',
        sourcePageRef: raw.sourcePageRef || 'استيراد جماعي',
        answerProvenance: raw.answerProvenance || 'human_verified',
        verificationStatus: 'needs_review',
        publicationStatus: 'review_queue',
        isOriginalUserPdf: false,
        createdAt: now,
        updatedAt: now,
      });
      added.push(id);
    });

    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'BULK_IMPORT_QUESTIONS',
      entityType: 'Question',
      entityId: 'bulk',
      summary: `استيراد ${added.length} سؤالاً إلى قائمة المراجعة (${errors.length} أخطاء تحقق).`,
    });
    store.save();
    res.json({ addedCount: added.length, errors });
  });

  router.get('/admin/audit-logs', requireAdmin, (_req, res) => {
    res.json({ logs: store.state.auditLogs.slice(0, 100) });
  });

  router.get('/admin/learning-events', requireAdmin, (_req, res) => {
    res.json({
      mode: learningEventAdapter.mode,
      events: store.state.learningEvents.slice(0, 100),
    });
  });

  return router;
}
