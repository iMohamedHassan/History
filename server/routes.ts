import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import type {
  DashboardSummary,
  ExamAttempt,
  ExamConfig,
  ExamResultQuestionReview,
  LearningActivityEvent,
  Lesson,
  MistakeItem,
  OptionExplanationItem,
  PracticeFeedbackResponse,
  PublicQuestion,
  Question,
  QuestionAttempt,
  SemesterId,
  SemesterProgressSummary,
  SolvedQuestion,
  Topic,
  TopicMasteryRecord,
  UserProfile,
} from '../shared/types';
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
  orderQuestionsPedagogically,
  selectBalancedExamQuestions,
  selectBalancedFullYearExamQuestions,
  shuffleArray,
} from './domain/scoring';
import { isDemoModeEnabled, store } from './store';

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

function buildMisconceptionNote(
  question: Question,
  studentAnswer: unknown,
  isCorrect: boolean | null
): string | undefined {
  if (isCorrect !== false) return undefined;
  if (question.options && question.options.length > 0 && typeof studentAnswer === 'string') {
    const picked = question.options.find((o) => o.id === studentAnswer);
    return picked?.misconception || question.misconceptionSummary;
  }
  if (question.type === 'true_false') {
    return question.misconceptionSummary || question.explanation;
  }
  return question.misconceptionSummary;
}

function buildOptionExplanations(question: Question): OptionExplanationItem[] | undefined {
  if (!question.options || question.options.length === 0) return undefined;
  return question.options.map((o) => {
    const isOptCorrect = o.id === String(question.correctAnswer);
    return {
      id: o.id,
      text: o.text,
      isCorrect: isOptCorrect,
      explanation: isOptCorrect
        ? question.explanation
        : o.misconception || 'هذا الخيار غير صحيح وفق المحتوى المعتمد للدرس.',
    };
  });
}

function enrichExamReview(
  rev: ExamResultQuestionReview,
  q: Question | undefined
): ExamResultQuestionReview {
  if (!q) return rev;
  const options =
    rev.options && rev.options.length > 0
      ? rev.options
      : q.options?.map((o) => ({ id: o.id, text: o.text }));
  const optionExplanations =
    rev.optionExplanations && rev.optionExplanations.length > 0
      ? rev.optionExplanations
      : buildOptionExplanations(q);
  const matchingPairs =
    rev.matchingPairs && rev.matchingPairs.length > 0 ? rev.matchingPairs : q.matchingPairs;
  const sourceContext = rev.sourceContext ?? q.sourceContext;
  const misconceptionNote =
    rev.misconceptionNote ??
    (rev.isUnanswered ? undefined : buildMisconceptionNote(q, rev.studentAnswer, rev.isCorrect));

  return {
    ...rev,
    sourceContext,
    options,
    optionExplanations,
    matchingPairs,
    misconceptionNote,
  };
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

function getSemesterTitle(semesterId?: SemesterId | 'all'): string {
  if (semesterId === 'sem2') return 'الفصل الدراسي الثاني';
  if (semesterId === 'all') return 'العام الدراسي الكامل';
  return 'الفصل الدراسي الأول';
}

function parseSemesterQuery(val: string | undefined): SemesterId | undefined {
  return val === 'sem1' || val === 'sem2' ? val : undefined;
}

function toPublicQuestion(
  q: Question,
  userId?: string,
  includeStatus = false
): PublicQuestion {
  const semId: SemesterId = q.semesterId ?? (q.unitId.startsWith('s2-') ? 'sem2' : 'sem1');
  const pub: PublicQuestion = {
    id: q.id,
    curriculumId: q.curriculumId,
    semesterId: semId,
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
    isOfficialTextbookQuestion: q.isOfficialTextbookQuestion,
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

function getAllLessonsFlat(semesterId?: SemesterId) {
  return store.state.curriculum.units
    .filter((u) => !semesterId || u.semesterId === semesterId)
    .flatMap((u) => u.lessons.map((l) => ({ unit: u, lesson: l })));
}

function getAllTopicsFlat(semesterId?: SemesterId) {
  return store.state.curriculum.units
    .filter((u) => !semesterId || u.semesterId === semesterId)
    .flatMap((u) =>
      u.lessons.flatMap((l) => l.topics.map((t) => ({ unit: u, lesson: l, topic: t })))
    );
}

function validateCurriculumLink(
  unitId: string,
  lessonId: string,
  topicId: string,
  expectedSemesterId?: SemesterId
): string | null {
  const unit = store.state.curriculum.units.find((u) => u.id === unitId);
  if (!unit) return 'الوحدة المحددة غير موجودة.';
  if (expectedSemesterId && unit.semesterId !== expectedSemesterId) {
    return 'الوحدة المحددة لا تنتمي إلى الفصل الدراسي المطلوب.';
  }
  const lesson = unit.lessons.find((l) => l.id === lessonId);
  if (!lesson) return 'الدرس المحدد لا ينتمي إلى هذه الوحدة.';
  if (lesson.semesterId !== unit.semesterId) {
    return 'تعارض في ارتباط الدرس بالفصل الدراسي.';
  }
  const topic = lesson.topics.find((t) => t.id === topicId);
  if (!topic) return 'الموضوع المحدد لا ينتمي إلى هذا الدرس.';
  if (topic.semesterId !== unit.semesterId) {
    return 'تعارض في ارتباط الموضوع بالفصل الدراسي.';
  }
  return null;
}

function getQuestionMap(): Map<string, Question> {
  return new Map(store.state.questions.map((q) => [q.id, q]));
}

function emitLearningEvent(
  userId: string,
  eventType: LearningActivityEvent['eventType'],
  payload: Record<string, unknown>
) {
  const event: LearningActivityEvent = {
    id: `evt-${crypto.randomUUID().slice(0, 8)}`,
    userId,
    eventType,
    payload,
    createdAt: new Date().toISOString(),
  };
  store.state.learningEvents.unshift(event);
  if (store.state.learningEvents.length > 1000) {
    store.state.learningEvents = store.state.learningEvents.slice(0, 1000);
  }
}

export function buildApiRouter(): Router {
  const router = Router();

  // =========================================================
  // Health & Config (no secrets exposed)
  // =========================================================
  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      module: 'national-history-learning-platform',
      aiAvailable: isAiAvailable(),
      storageMode: store.storageMode,
      demoEnabled: isDemoModeEnabled(),
      adminClaimed: store.isAdminClaimed(),
      adminEnvConfigured: store.isAdminEnvConfigured(),
      adminBootstrapAllowed: store.isAdminBootstrapAllowed(),
    });
  });

  // =========================================================
  // Auth Endpoints (Real Student Accounts + Hardened Admin)
  // =========================================================
  router.get('/auth/config', (_req, res) => {
    res.json({
      demoEnabled: isDemoModeEnabled(),
      adminClaimed: store.isAdminClaimed(),
      adminEnvConfigured: store.isAdminEnvConfigured(),
      adminBootstrapAllowed: store.isAdminBootstrapAllowed(),
      storageMode: store.storageMode,
    });
  });

  router.get('/auth/admin-status', (_req, res) => {
    res.json({
      claimed: store.isAdminClaimed(),
      envConfigured: store.isAdminEnvConfigured(),
      bootstrapAllowed: store.isAdminBootstrapAllowed(),
      storageMode: store.storageMode,
    });
  });

  router.post('/auth/register', rateLimit(15, 60_000), (req, res) => {
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName : '';
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    try {
      const user = store.createStudentUser({ displayName, email, password });
      const token = store.createSession(user.id, 'student', 72);
      res.status(201).json({ token, user });
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'INVALID_EMAIL') {
        return res.status(400).json({ error: 'أدخل بريداً إلكترونياً صحيحاً.' });
      }
      if (code === 'INVALID_NAME') {
        return res.status(400).json({ error: 'يجب أن يتكون الاسم من حرفين على الأقل.' });
      }
      if (code === 'WEAK_PASSWORD') {
        return res.status(400).json({ error: 'يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.' });
      }
      if (code === 'EMAIL_EXISTS') {
        return res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل بالفعل. سجّل الدخول بدلاً من ذلك.' });
      }
      return res.status(500).json({ error: 'تعذر إنشاء الحساب حالياً.' });
    }
  });

  router.post('/auth/login', rateLimit(20, 60_000), (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email.trim() || !password) {
      return res.status(400).json({ error: 'أدخل البريد الإلكتروني وكلمة المرور.' });
    }
    const user = store.verifyStudentLogin(email, password);
    if (!user) {
      return res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.' });
    }
    const token = store.createSession(user.id, 'student', 72);
    res.json({ token, user });
  });

  router.post('/auth/demo-student', rateLimit(20, 60_000), (_req, res) => {
    if (!isDemoModeEnabled()) {
      return res.status(403).json({ error: 'وضع التجربة معطّل في هذه البيئة. يرجى إنشاء حساب أو تسجيل الدخول.' });
    }
    const demo = store.state.users.find((u) => u.id === 'demo-student-1');
    if (!demo) {
      return res.status(500).json({ error: 'تعذر تهيئة حساب التجربة.' });
    }
    const token = store.createSession(demo.id, 'student', 48);
    const { passwordHash: _, ...profile } = demo;
    res.json({ token, user: profile });
  });

  router.post('/auth/admin/claim', rateLimit(10, 60_000), (req, res) => {
    if (!store.isAdminBootstrapAllowed()) {
      return res.status(403).json({
        error: store.isAdminClaimed()
          ? 'تم إعداد كلمة مرور الإدارة مسبقاً.'
          : 'الإعداد الأولي المباشر غير مسموح في بيئة الإنتاج. اضبط متغير البيئة ADMIN_PASSCODE.',
      });
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6) {
      return res.status(400).json({ error: 'يجب أن تتكون كلمة مرور الإدارة من 6 أحرف على الأقل.' });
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
      return res.status(409).json({ error: 'لم يتم تعيين كلمة مرور الإدارة بعد.' });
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
  // Dashboard, Curriculum, Lesson & Topic Study Endpoints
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

    const topicMasteries = new Map<string, TopicMasteryRecord>();
    const allLessons = getAllLessonsFlat();
    let totalTopicsCount = 0;
    let studiedTopicsCount = 0;
    let contentCompletedTopicsCount = 0;
    let masteredTopicsCount = 0;

    for (const { unit, lesson } of allLessons) {
      if (!lesson.published) continue;
      for (const topic of lesson.topics) {
        if (topic.published === false) continue;
        totalTopicsCount++;
        const studyState = store.getTopicStudyState(userId, topic.id);
        const m = computeTopicMastery(topic.id, lesson.id, unit.id, userAttempts, qMap, Date.now(), studyState, unit.semesterId);
        topicMasteries.set(topic.id, m);
        if (m.learningState !== 'not_started') studiedTopicsCount++;
        if (m.contentCompleted) contentCompletedTopicsCount++;
        if (m.learningState === 'mastered') masteredTopicsCount++;
      }
    }

    let masteredLessonsCount = 0;
    const lessonsInProgress: DashboardSummary['lessonsInProgress'] = [];
    for (const { unit, lesson } of allLessons) {
      if (!lesson.published) continue;
      const activeTopics = lesson.topics.filter((t) => t.published !== false);
      const lessonQs = publishedQuestions.filter((q) => q.lessonId === lesson.id);
      const answeredInLesson = lessonQs.filter((q) => uniqueAnswered.has(q.id)).length;
      const lessonObj = objectiveAttempts.filter((a) => a.lessonId === lesson.id);
      const lessonCorrect = lessonObj.filter((a) => a.isCorrect === true).length;
      const accuracy = lessonObj.length > 0 ? Math.round((lessonCorrect / lessonObj.length) * 100) : 0;
      const topicMs = activeTopics.map((t) => topicMasteries.get(t.id)).filter(Boolean) as TopicMasteryRecord[];
      const topicsCompleted = topicMs.filter((m) => m.contentCompleted || m.learningState === 'mastered').length;
      const allMastered = topicMs.length > 0 && topicMs.every((m) => m.masteryLevel === 'mastered');
      if (allMastered) masteredLessonsCount++;
      const hasAnyActivity = answeredInLesson > 0 || topicMs.some((m) => m.learningState !== 'not_started');
      if (hasAnyActivity) {
        lessonsInProgress.push({
          semesterId: unit.semesterId,
          semesterTitle: getSemesterTitle(unit.semesterId),
          lessonId: lesson.id,
          unitId: unit.id,
          title: lesson.title,
          answered: answeredInLesson,
          total: lessonQs.length,
          topicsCompleted,
          topicsTotal: activeTopics.length,
          accuracyPercent: accuracy,
          masteryState: allMastered ? 'mastered' : topicsCompleted > 0 || answeredInLesson > 0 ? 'studying' : 'not_started',
        });
      }
    }

    // Last studied topic (real user study state only)
    const userStudyStates = store.state.topicStudyStates
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.lastStudiedAt).getTime() - new Date(a.lastStudiedAt).getTime());

    let lastStudied: DashboardSummary['lastStudied'] = null;
    if (userStudyStates.length > 0) {
      const latest = userStudyStates[0];
      const found = getAllTopicsFlat().find((x) => x.topic.id === latest.topicId);
      if (found) {
        lastStudied = {
          semesterId: found.unit.semesterId,
          semesterTitle: getSemesterTitle(found.unit.semesterId),
          lessonId: found.lesson.id,
          lessonTitle: found.lesson.title,
          topicId: found.topic.id,
          topicTitle: found.topic.title,
          unitOrder: found.unit.order,
          lessonOrder: found.lesson.order,
          lastStudiedAt: latest.lastStudiedAt,
          contentCompleted: Boolean(latest.contentCompletedAt),
        };
      }
    }

    const allMistakes = buildMistakesList(userId);
    const openMistakes = allMistakes.filter((m) => !m.cleared);
    const mistakesOpenCount = openMistakes.length;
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
      const unitTopics = u.lessons.flatMap((l) => l.topics.filter((t) => t.published !== false));
      const unitTopicMs = unitTopics.map((t) => topicMasteries.get(t.id)).filter(Boolean) as TopicMasteryRecord[];
      const completedLessons = u.lessons.filter((l) => {
        const ms = l.topics.filter((t) => t.published !== false).map((t) => topicMasteries.get(t.id)).filter(Boolean) as TopicMasteryRecord[];
        return ms.length > 0 && ms.every((m) => m.masteryLevel === 'mastered');
      }).length;
      return {
        id: u.id,
        semesterId: u.semesterId,
        semesterTitle: getSemesterTitle(u.semesterId),
        order: u.order,
        title: u.title,
        totalLessons: u.lessons.length,
        completedLessons,
        totalTopics: unitTopics.length,
        contentCompletedTopics: unitTopicMs.filter((m) => m.contentCompleted).length,
        masteredTopics: unitTopicMs.filter((m) => m.learningState === 'mastered').length,
        totalQuestions: unitQs.length,
        answeredQuestions: unitAnswered,
        accuracyPercent: unitObj.length > 0 ? Math.round((unitCorrect / unitObj.length) * 100) : 0,
      };
    });

    const bySemester: SemesterProgressSummary[] = store.state.curriculum.semesters.map((sem) => {
      const semUnits = store.state.curriculum.units.filter((u) => u.semesterId === sem.id);
      const semLessons = semUnits.flatMap((u) => u.lessons.filter((l) => l.published));
      const semTopics = semLessons.flatMap((l) => l.topics.filter((t) => t.published !== false));
      const semTopicMs = semTopics.map((t) => topicMasteries.get(t.id)).filter(Boolean) as TopicMasteryRecord[];
      const semQs = publishedQuestions.filter((q) => q.semesterId === sem.id);
      const semAnswered = semQs.filter((q) => uniqueAnswered.has(q.id)).length;
      const semAttempts = userAttempts.filter((a) => (a.semesterId ?? (a.unitId.startsWith('s2-') ? 'sem2' : 'sem1')) === sem.id);
      const semObj = semAttempts.filter((a) => a.isCorrect !== null);
      const semCorrect = semObj.filter((a) => a.isCorrect === true).length;
      const completedLessons = semLessons.filter((l) => {
        const ms = l.topics.filter((t) => t.published !== false).map((t) => topicMasteries.get(t.id)).filter(Boolean) as TopicMasteryRecord[];
        return ms.length > 0 && ms.every((m) => m.masteryLevel === 'mastered');
      }).length;
      const masteredTopics = semTopicMs.filter((m) => m.learningState === 'mastered').length;
      const contentCompletedTopics = semTopicMs.filter((m) => m.contentCompleted).length;
      const studiedTopics = semTopicMs.filter((m) => m.learningState !== 'not_started').length;
      const completionPercent =
        semTopics.length > 0
          ? Math.round(((contentCompletedTopics + masteredTopics) / (semTopics.length * 2)) * 100)
          : 0;
      return {
        id: sem.id,
        order: sem.order,
        title: sem.title,
        shortTitle: sem.shortTitle,
        officialPartLabel: sem.officialPartLabel,
        totalUnits: semUnits.length,
        totalLessons: semLessons.length,
        completedLessons,
        totalTopics: semTopics.length,
        studiedTopics,
        contentCompletedTopics,
        masteredTopics,
        totalQuestions: semQs.length,
        answeredQuestions: semAnswered,
        totalAttempts: semAttempts.length,
        accuracyPercent: semObj.length > 0 ? Math.round((semCorrect / semObj.length) * 100) : 0,
        completionPercent,
        mistakesOpenCount: openMistakes.filter((m) => m.question.semesterId === sem.id).length,
      };
    });

    const weakTopics = Array.from(topicMasteries.values())
      .filter((m) => m.attemptsCount > 0 && m.accuracyPercent < 75)
      .sort((a, b) => a.accuracyPercent - b.accuracyPercent)
      .slice(0, 6)
      .map((m) => {
        const found = allLessons.find((x) => x.lesson.id === m.lessonId);
        const topic = found?.lesson.topics.find((t) => t.id === m.topicId);
        const semId = found?.unit.semesterId ?? 'sem1';
        return {
          semesterId: semId,
          semesterTitle: getSemesterTitle(semId),
          topicId: m.topicId,
          topicTitle: topic?.title ?? m.topicId,
          lessonId: m.lessonId,
          lessonTitle: found?.lesson.title ?? m.lessonId,
          accuracyPercent: m.accuracyPercent,
          attemptsCount: m.attemptsCount,
        };
      });

    // Structured recommended next step
    let recommendedNext: DashboardSummary['recommendedNext'];
    if (lastStudied && !lastStudied.contentCompleted) {
      recommendedNext = {
        actionType: 'continue_topic',
        title: `متابعة دراسة: ${lastStudied.topicTitle}`,
        description: `${lastStudied.semesterTitle} — ${lastStudied.lessonTitle}`,
        semesterId: lastStudied.semesterId,
        lessonId: lastStudied.lessonId,
        topicId: lastStudied.topicId,
      };
    } else if (lastStudied && lastStudied.contentCompleted) {
      const m = topicMasteries.get(lastStudied.topicId);
      if (m && m.attemptsCount === 0) {
        recommendedNext = {
          actionType: 'practice_topic',
          title: `تطبيق أسئلة الموضوع: ${lastStudied.topicTitle}`,
          description: 'أتممت قراءة الشرح — حان وقت التدريب المتدرج لترسيخ الفهم.',
          semesterId: lastStudied.semesterId,
          lessonId: lastStudied.lessonId,
          topicId: lastStudied.topicId,
        };
      } else {
        // Stay inside the same semester first before suggesting the next semester
        const sameSemNext = getAllTopicsFlat(lastStudied.semesterId).find((x) => {
          const tm = topicMasteries.get(x.topic.id);
          return x.topic.published !== false && (!tm || tm.learningState === 'not_started');
        });
        const anyNext = sameSemNext ?? getAllTopicsFlat().find((x) => {
          const tm = topicMasteries.get(x.topic.id);
          return x.topic.published !== false && (!tm || tm.learningState === 'not_started');
        });
        if (mistakesOpenCount >= 3) {
          recommendedNext = {
            actionType: 'review_mistakes',
            title: 'مراجعة دفتر الأخطاء',
            description: `لديك ${mistakesOpenCount} أسئلة تحتاج إلى إعادة محاولة وإثبات إتقان.`,
          };
        } else if (anyNext) {
          recommendedNext = {
            actionType: 'continue_topic',
            title: `انتقل إلى الموضوع التالي: ${anyNext.topic.title}`,
            description: `${getSemesterTitle(anyNext.unit.semesterId)} · الوحدة ${anyNext.unit.order} — ${anyNext.lesson.title}`,
            semesterId: anyNext.unit.semesterId,
            lessonId: anyNext.lesson.id,
            topicId: anyNext.topic.id,
          };
        } else {
          recommendedNext = {
            actionType: 'lesson_assessment',
            title: 'اختبار شامل للدرس',
            description: 'تحقق من إتقانك لجميع موضوعات الدرس.',
            semesterId: lastStudied.semesterId,
            lessonId: lastStudied.lessonId,
          };
        }
      }
    } else if (mistakesOpenCount >= 2) {
      recommendedNext = {
        actionType: 'review_mistakes',
        title: 'مراجعة دفتر الأخطاء',
        description: `لديك ${mistakesOpenCount} أسئلة تحتاج إلى إثبات إتقان عبر محاولات مستقلة.`,
      };
    } else {
      const firstPair = allLessons[0];
      const firstTopic = firstPair?.lesson.topics[0];
      recommendedNext = {
        actionType: 'start_lesson',
        title: firstTopic ? `ابدأ بالدرس الأول: ${firstTopic.title}` : 'ابدأ دراسة المنهج',
        description: 'ادرس شرح الموضوع بوضوح، ثم تدرّب على أسئلته المتدرجة.',
        semesterId: firstPair?.unit.semesterId,
        lessonId: firstPair?.lesson.id,
        topicId: firstTopic?.id,
      };
    }

    const recentSessions: DashboardSummary['recentSessions'] = [
      ...store.state.practiceSessions
        .filter((s) => s.userId === userId)
        .slice(-4)
        .reverse()
        .map((s) => {
          const topicTitle = s.topicId
            ? getAllTopicsFlat().find((x) => x.topic.id === s.topicId)?.topic.title
            : undefined;
          const lessonTitle = s.lessonId
            ? allLessons.find((x) => x.lesson.id === s.lessonId)?.lesson.title
            : undefined;
          const label = topicTitle
            ? `تدريب: ${topicTitle}`
            : lessonTitle
              ? `تدريب درس: ${lessonTitle}`
              : s.mode === 'mistakes'
                ? 'مراجعة دفتر الأخطاء'
                : 'جلسة مراجعة';
          return {
            id: s.id,
            label,
            date: s.updatedAt,
            answeredCount: s.answeredIds.length,
            totalCount: s.questionIds.length,
            kind: s.mode === 'topic' ? ('topic' as const) : ('practice' as const),
            semesterId: s.semesterId,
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
          semesterId: e.semesterId,
        })),
    ]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 6);

    const summary: DashboardSummary = {
      user: req.user!,
      curriculumTitle: store.state.curriculum.title,
      academicYear: store.state.curriculum.academicYear,
      totalQuestions: publishedQuestions.length,
      totalOriginalQuestions: publishedQuestions.filter((q) => q.isOriginalUserPdf).length,
      totalOfficialTextbookQuestions: publishedQuestions.filter((q) => q.isOfficialTextbookQuestion).length,
      totalAdditionalQuestions: publishedQuestions.filter(
        (q) => q.sourceClassification === 'derived_supplementary' || q.sourceClassification === 'ai_generated'
      ).length,
      totalAssessmentQuestions: publishedQuestions.filter((q) => q.sourceClassification === 'moe_assessment_book').length,
      totalTopicsCount,
      studiedTopicsCount,
      contentCompletedTopicsCount,
      masteredTopicsCount,
      answeredUniqueCount: uniqueAnswered.size,
      totalAttemptsCount: userAttempts.length,
      overallAccuracyPercent,
      masteredLessonsCount,
      totalLessonsCount: allLessons.filter((x) => x.lesson.published).length,
      mistakesOpenCount,
      bookmarksCount,
      dueRevisionCount,
      bySemester,
      lastStudied,
      units: unitsSummary,
      lessonsInProgress: lessonsInProgress.slice(0, 6),
      weakTopics,
      recommendedNext,
      recentSessions,
      aiAvailable: isAiAvailable(),
      storageMode: store.storageMode,
    };
    res.json(summary);
  });

  router.get('/curriculum', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const semFilter = parseSemesterQuery(req.query.semesterId as string | undefined);
    const publishedQuestions = store.state.questions.filter((q) => q.publicationStatus === 'published');
    const userAttempts = store.state.attempts.filter((a) => a.userId === userId);
    const uniqueAnswered = new Set(userAttempts.map((a) => a.questionId));
    const qMap = getQuestionMap();

    const mapUnit = (u: (typeof store.state.curriculum.units)[number]) => ({
      ...u,
      lessons: u.lessons
        .filter((l) => l.published)
        .map((l) => {
          const activeTopics = l.topics.filter((t) => t.published !== false);
          const lQs = publishedQuestions.filter((q) => q.lessonId === l.id);
          const lObj = userAttempts.filter((a) => a.lessonId === l.id && a.isCorrect !== null);
          const lCorrect = lObj.filter((a) => a.isCorrect === true).length;
          const topicMs = activeTopics.map((t) =>
            computeTopicMastery(t.id, l.id, u.id, userAttempts, qMap, Date.now(), store.getTopicStudyState(userId, t.id), u.semesterId)
          );
          const studiedTopics = topicMs.filter((m) => m.learningState !== 'not_started').length;
          const contentCompletedTopics = topicMs.filter((m) => m.contentCompleted).length;
          const masteredTopics = topicMs.filter((m) => m.masteryLevel === 'mastered').length;
          return {
            ...l,
            topics: activeTopics.map((t, idx) => ({
              id: t.id,
              semesterId: t.semesterId ?? u.semesterId,
              lessonId: t.lessonId,
              order: t.order ?? idx + 1,
              title: t.title,
              estimatedMinutes: t.estimatedMinutes ?? 5,
              learningOutcome: t.learningOutcome,
              sourcePageRef: t.sourcePageRef,
              learningState: topicMs[idx].learningState,
              contentCompleted: topicMs[idx].contentCompleted,
              questionCount: lQs.filter((q) => q.topicId === t.id).length,
            })),
            estimatedMinutes:
              l.estimatedMinutes ?? activeTopics.reduce((sum, t) => sum + (t.estimatedMinutes ?? 5), 0),
            questionCount: lQs.length,
            originalQuestionCount: lQs.filter((q) => q.isOriginalUserPdf).length,
            officialTextbookQuestionCount: lQs.filter((q) => q.isOfficialTextbookQuestion).length,
            answeredCount: lQs.filter((q) => uniqueAnswered.has(q.id)).length,
            accuracyPercent: lObj.length > 0 ? Math.round((lCorrect / lObj.length) * 100) : 0,
            studiedTopicsCount: studiedTopics,
            contentCompletedTopicsCount: contentCompletedTopics,
            masteredTopicsCount: masteredTopics,
            totalTopicsCount: activeTopics.length,
            completionState:
              masteredTopics === activeTopics.length && activeTopics.length > 0
                ? 'mastered'
                : studiedTopics > 0 || lQs.some((q) => uniqueAnswered.has(q.id))
                  ? 'in_progress'
                  : 'not_started',
          };
        }),
    });

    const enrichedSemesters = store.state.curriculum.semesters
      .filter((s) => !semFilter || s.id === semFilter)
      .map((s) => {
        const semUnits = store.state.curriculum.units
          .filter((u) => u.semesterId === s.id)
          .map(mapUnit);
        const semLessons = semUnits.flatMap((u) => u.lessons);
        const totalTopics = semLessons.reduce((sum, l) => sum + l.totalTopicsCount, 0);
        const completedTopics = semLessons.reduce((sum, l) => sum + l.contentCompletedTopicsCount, 0);
        const masteredTopics = semLessons.reduce((sum, l) => sum + l.masteredTopicsCount, 0);
        const totalQuestions = semLessons.reduce((sum, l) => sum + l.questionCount, 0);
        const answeredQuestions = semLessons.reduce((sum, l) => sum + l.answeredCount, 0);
        return {
          ...s,
          units: semUnits,
          stats: {
            totalUnits: semUnits.length,
            totalLessons: semLessons.length,
            totalTopics,
            completedTopics,
            masteredTopics,
            totalQuestions,
            answeredQuestions,
            completionPercent:
              totalTopics > 0 ? Math.round(((completedTopics + masteredTopics) / (totalTopics * 2)) * 100) : 0,
          },
        };
      });

    const flatUnits = enrichedSemesters.flatMap((s) => s.units);

    res.json({
      curriculum: {
        ...store.state.curriculum,
        semesters: enrichedSemesters,
        units: flatUnits,
      },
    });
  });

  router.get('/lessons/:lessonId', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const allLessons = getAllLessonsFlat();
    const current = allLessons.find((x) => x.lesson.id === req.params.lessonId);
    if (!current) {
      return res.status(404).json({ error: 'الدرس غير موجود.' });
    }
    const { unit, lesson } = current;
    // Strictly keep prev/next lesson navigation inside the SAME semester
    const semLessons = getAllLessonsFlat(unit.semesterId);
    const idx = semLessons.findIndex((x) => x.lesson.id === lesson.id);
    const prevLesson = idx > 0 ? { id: semLessons[idx - 1].lesson.id, title: semLessons[idx - 1].lesson.title } : null;
    const nextLesson =
      idx < semLessons.length - 1
        ? { id: semLessons[idx + 1].lesson.id, title: semLessons[idx + 1].lesson.title }
        : null;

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

    const activeTopics = lesson.topics.filter((t) => t.published !== false);
    const topicProgress = activeTopics.map((t, i) => {
      const studyState = store.getTopicStudyState(userId, t.id);
      const mastery = computeTopicMastery(t.id, lesson.id, unit.id, userAttempts, qMap, Date.now(), studyState, unit.semesterId);
      return {
        ...t,
        order: t.order ?? i + 1,
        estimatedMinutes: t.estimatedMinutes ?? 5,
        questionCount: lQs.filter((q) => q.topicId === t.id).length,
        mastery,
      };
    });

    const lessonExams = store.state.examAttempts
      .filter(
        (e) =>
          e.userId === userId &&
          e.examType === 'lesson' &&
          e.config.lessonIds?.includes(lesson.id) &&
          e.status === 'submitted'
      )
      .sort((a, b) => new Date(b.submittedAt || b.startedAt).getTime() - new Date(a.submittedAt || a.startedAt).getTime())
      .map((e) => ({
        id: e.id,
        submittedAt: e.submittedAt || e.startedAt,
        objectiveScorePercent: e.result?.objectiveScorePercent ?? 0,
        questionCount: e.questionIds.length,
      }));

    res.json({
      semester: { id: unit.semesterId, title: getSemesterTitle(unit.semesterId) },
      unit: { id: unit.id, semesterId: unit.semesterId, order: unit.order, title: unit.title },
      lesson: {
        ...lesson,
        estimatedMinutes:
          lesson.estimatedMinutes ?? activeTopics.reduce((sum, t) => sum + (t.estimatedMinutes ?? 5), 0),
        topics: topicProgress,
      },
      prevLesson,
      nextLesson,
      lessonExams,
      stats: {
        totalQuestions: lQs.length,
        originalQuestions: lQs.filter((q) => q.isOriginalUserPdf).length,
        officialTextbookQuestions: lQs.filter((q) => q.isOfficialTextbookQuestion).length,
        additionalQuestions: lQs.filter((q) => !q.isOriginalUserPdf && !q.isOfficialTextbookQuestion).length,
        answeredUnique: lQs.filter((q) => uniqueAnswered.has(q.id)).length,
        contentCompletedTopics: topicProgress.filter((t) => t.mastery.contentCompleted).length,
        masteredTopics: topicProgress.filter((t) => t.mastery.learningState === 'mastered').length,
        totalTopics: topicProgress.length,
        accuracyPercent: obj.length > 0 ? Math.round((correct / obj.length) * 100) : 0,
        countsByType,
      },
      questionsPreview: lQs.map((q) => toPublicQuestion(q, userId, true)),
    });
  });

  // Dedicated Topic Study page data + reading progress tracking
  router.get('/topics/:topicId', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const allTopics = getAllTopicsFlat().filter((x) => x.topic.published !== false);
    const current = allTopics.find((x) => x.topic.id === req.params.topicId);
    if (!current) {
      return res.status(404).json({ error: 'الموضوع غير موجود.' });
    }
    const { unit, lesson, topic } = current;
    const lessonTopics = lesson.topics.filter((t) => t.published !== false);
    const topicIndexInLesson = lessonTopics.findIndex((t) => t.id === topic.id);

    // Strictly scope prev/next topic navigation inside the SAME semester
    const semTopics = getAllTopicsFlat(unit.semesterId).filter((x) => x.topic.published !== false);
    const idx = semTopics.findIndex((x) => x.topic.id === topic.id);
    const prevItem = idx > 0 ? semTopics[idx - 1] : null;
    const nextItem = idx < semTopics.length - 1 ? semTopics[idx + 1] : null;

    const userAttempts = store.state.attempts.filter((a) => a.userId === userId && a.topicId === topic.id);
    const studyState = store.getTopicStudyState(userId, topic.id);
    const qMap = getQuestionMap();
    const mastery = computeTopicMastery(topic.id, lesson.id, unit.id, userAttempts, qMap, Date.now(), studyState, unit.semesterId);

    const topicQuestions = store.state.questions.filter(
      (q) => q.topicId === topic.id && q.publicationStatus === 'published'
    );

    res.json({
      semester: { id: unit.semesterId, title: getSemesterTitle(unit.semesterId) },
      unit: { id: unit.id, semesterId: unit.semesterId, order: unit.order, title: unit.title },
      lesson: { id: lesson.id, order: lesson.order, title: lesson.title, sourcePages: lesson.sourcePages },
      topic: { ...topic, order: topic.order ?? topicIndexInLesson + 1, estimatedMinutes: topic.estimatedMinutes ?? 5 },
      topicIndex: topicIndexInLesson + 1,
      totalTopicsInLesson: lessonTopics.length,
      prevTopic: prevItem
        ? { id: prevItem.topic.id, title: prevItem.topic.title, lessonId: prevItem.lesson.id, lessonTitle: prevItem.lesson.title }
        : null,
      nextTopic: nextItem
        ? { id: nextItem.topic.id, title: nextItem.topic.title, lessonId: nextItem.lesson.id, lessonTitle: nextItem.lesson.title }
        : null,
      questionCount: topicQuestions.length,
      objectiveCount: topicQuestions.filter((q) => q.type !== 'essay').length,
      essayCount: topicQuestions.filter((q) => q.type === 'essay').length,
      mastery,
    });
  });

  router.post('/topics/:topicId/start', requireAuth, (req: AuthedRequest, res) => {
    const found = getAllTopicsFlat().find((x) => x.topic.id === req.params.topicId);
    if (!found) return res.status(404).json({ error: 'الموضوع غير موجود.' });
    const rec = store.markTopicStudying(req.user!.id, found.topic.id, found.lesson.id, found.unit.id, found.unit.semesterId);
    emitLearningEvent(req.user!.id, 'topic_started', {
      semesterId: found.unit.semesterId,
      topicId: found.topic.id,
      lessonId: found.lesson.id,
    });
    store.save();
    const userAttempts = store.state.attempts.filter((a) => a.userId === req.user!.id);
    const mastery = computeTopicMastery(
      found.topic.id,
      found.lesson.id,
      found.unit.id,
      userAttempts,
      getQuestionMap(),
      Date.now(),
      rec,
      found.unit.semesterId
    );
    res.json({ studyState: rec, mastery });
  });

  router.post('/topics/:topicId/complete-content', requireAuth, (req: AuthedRequest, res) => {
    const found = getAllTopicsFlat().find((x) => x.topic.id === req.params.topicId);
    if (!found) return res.status(404).json({ error: 'الموضوع غير موجود.' });
    // Marks reading content completed ONLY — NEVER marks topic mastered!
    const rec = store.markTopicContentCompleted(req.user!.id, found.topic.id, found.lesson.id, found.unit.id, found.unit.semesterId);
    emitLearningEvent(req.user!.id, 'topic_content_completed', {
      semesterId: found.unit.semesterId,
      topicId: found.topic.id,
      lessonId: found.lesson.id,
    });
    store.save();
    const userAttempts = store.state.attempts.filter((a) => a.userId === req.user!.id);
    const mastery = computeTopicMastery(
      found.topic.id,
      found.lesson.id,
      found.unit.id,
      userAttempts,
      getQuestionMap(),
      Date.now(),
      rec,
      found.unit.semesterId
    );
    res.json({ studyState: rec, mastery });
  });

  // =========================================================
  // Question Bank (search & filter — never leaks answers)
  // =========================================================
  router.get('/questions', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const {
      semesterId,
      unitId,
      lessonId,
      topicId,
      type,
      difficulty,
      source,
      status,
      search,
    } = req.query as Record<string, string | undefined>;
    const semFilter = parseSemesterQuery(semesterId);

    let list = store.state.questions.filter((q) => q.publicationStatus === 'published');
    if (semFilter) list = list.filter((q) => q.semesterId === semFilter);
    if (unitId) list = list.filter((q) => q.unitId === unitId);
    if (lessonId) list = list.filter((q) => q.lessonId === lessonId);
    if (topicId) list = list.filter((q) => q.topicId === topicId);
    if (type) list = list.filter((q) => q.type === type);
    if (difficulty) list = list.filter((q) => q.difficulty === difficulty);
    if (source === 'original') list = list.filter((q) => q.isOriginalUserPdf);
    if (source === 'official_textbook') list = list.filter((q) => q.sourceClassification === 'moe_student_book');
    if (source === 'additional') list = list.filter((q) => q.sourceClassification === 'derived_supplementary' || q.sourceClassification === 'ai_generated');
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
  // Solved Questions Study Guide (grouped by Unit -> Lesson -> Topic)
  // =========================================================
  router.get('/solved-questions', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const {
      semesterId,
      unitId,
      lessonId,
      topicId,
      type,
      difficulty,
      source,
      search,
    } = req.query as Record<string, string | undefined>;
    const semFilter = parseSemesterQuery(semesterId);

    const topicMeta = new Map<
      string,
      {
        semesterId: SemesterId;
        semesterTitle: string;
        unitOrder: number;
        unitTitle: string;
        lessonOrder: number;
        lessonTitle: string;
        topicOrder: number;
        topicTitle: string;
      }
    >();
    const unitOrderMap = new Map<string, number>();
    const lessonOrderMap = new Map<string, number>();

    for (const unit of store.state.curriculum.units) {
      const semId: SemesterId = unit.semesterId ?? (unit.id.startsWith('s2-') ? 'sem2' : 'sem1');
      unitOrderMap.set(unit.id, unit.order);
      for (const lesson of unit.lessons) {
        lessonOrderMap.set(lesson.id, lesson.order);
        lesson.topics.forEach((topic, tIdx) => {
          topicMeta.set(topic.id, {
            semesterId: semId,
            semesterTitle: getSemesterTitle(semId),
            unitOrder: unit.order,
            unitTitle: unit.title,
            lessonOrder: lesson.order,
            lessonTitle: lesson.title,
            topicOrder: topic.order ?? tIdx + 1,
            topicTitle: topic.title,
          });
        });
      }
    }

    const typeRank: Record<string, number> = {
      mcq: 1,
      source_analysis: 2,
      timeline_reading: 3,
      true_false: 4,
      fill_blank: 5,
      short_answer: 6,
      chronology: 7,
      matching: 8,
      cause_effect: 9,
      comparison: 10,
      essay: 11,
    };

    const userBookmarks = new Set(
      store.state.bookmarks.filter((b) => b.userId === userId).map((b) => b.questionId)
    );

    const published = store.state.questions.filter((q) => q.publicationStatus === 'published');

    // Lesson counts reflect the unfiltered published set so navigation badges stay accurate
    const countsByLesson: Record<string, number> = {};
    for (const q of published) {
      countsByLesson[q.lessonId] = (countsByLesson[q.lessonId] || 0) + 1;
    }

    let list = published;
    if (semFilter) list = list.filter((q) => q.semesterId === semFilter);
    if (unitId) list = list.filter((q) => q.unitId === unitId);
    if (lessonId) list = list.filter((q) => q.lessonId === lessonId);
    if (topicId) list = list.filter((q) => q.topicId === topicId);
    if (type) list = list.filter((q) => q.type === type);
    if (difficulty) list = list.filter((q) => q.difficulty === difficulty);
    if (source === 'original') list = list.filter((q) => q.isOriginalUserPdf);
    if (source === 'official_textbook') list = list.filter((q) => q.sourceClassification === 'moe_student_book');
    if (source === 'additional') {
      list = list.filter(
        (q) => q.sourceClassification === 'derived_supplementary' || q.sourceClassification === 'ai_generated'
      );
    }
    if (source === 'assessment') list = list.filter((q) => q.sourceClassification === 'moe_assessment_book');
    if (search && search.trim()) {
      const needle = normalizeArabic(search.trim());
      list = list.filter(
        (q) =>
          normalizeArabic(q.prompt).includes(needle) ||
          normalizeArabic(q.explanation || '').includes(needle)
      );
    }

    const sorted = [...list].sort((a, b) => {
      const semA = a.semesterId === 'sem2' ? 2 : 1;
      const semB = b.semesterId === 'sem2' ? 2 : 1;
      if (semA !== semB) return semA - semB;
      const uA = unitOrderMap.get(a.unitId) ?? 99;
      const uB = unitOrderMap.get(b.unitId) ?? 99;
      if (uA !== uB) return uA - uB;
      const lA = lessonOrderMap.get(a.lessonId) ?? 99;
      const lB = lessonOrderMap.get(b.lessonId) ?? 99;
      if (lA !== lB) return lA - lB;
      const tRankA = typeRank[a.type] ?? 99;
      const tRankB = typeRank[b.type] ?? 99;
      if (tRankA !== tRankB) return tRankA - tRankB;
      return (a.orderInLesson ?? 999) - (b.orderInLesson ?? 999);
    });

    const solved: SolvedQuestion[] = sorted.map((q) => {
      const meta = topicMeta.get(q.topicId);
      const semId: SemesterId = meta?.semesterId ?? (q.semesterId === 'sem2' ? 'sem2' : 'sem1');
      const correctStr = String(q.correctAnswer);
      const options = q.options?.map((o) => ({
        id: o.id,
        text: o.text,
        isCorrect: o.id === correctStr,
        misconception: o.misconception,
      }));
      return {
        id: q.id,
        semesterId: semId,
        semesterTitle: meta?.semesterTitle ?? getSemesterTitle(semId),
        unitId: q.unitId,
        unitOrder: meta?.unitOrder ?? (unitOrderMap.get(q.unitId) ?? 1),
        unitTitle: meta?.unitTitle ?? q.unitId,
        lessonId: q.lessonId,
        lessonOrder: meta?.lessonOrder ?? (lessonOrderMap.get(q.lessonId) ?? 1),
        lessonTitle: meta?.lessonTitle ?? q.lessonId,
        topicId: q.topicId,
        topicOrder: meta?.topicOrder ?? 1,
        topicTitle: meta?.topicTitle ?? '',
        orderInLesson: q.orderInLesson,
        type: q.type,
        prompt: q.prompt,
        sourceContext: q.sourceContext,
        options,
        optionExplanations: buildOptionExplanations(q),
        chronologyItems: q.chronologyItems,
        matchingPairs: q.matchingPairs,
        correctAnswer: q.correctAnswer,
        acceptedAnswers: q.acceptedAnswers,
        explanation: q.explanation,
        conceptNote: q.conceptNote,
        reinforcementNote: q.reinforcementNote,
        misconceptionSummary: q.misconceptionSummary,
        modelAnswerOutline: q.modelAnswerOutline,
        rubric: q.rubric,
        difficulty: q.difficulty,
        skill: q.skill,
        sourceClassification: q.sourceClassification,
        sourceDocumentId: q.sourceDocumentId,
        sourcePageRef: q.sourcePageRef,
        answerProvenance: q.answerProvenance,
        isOriginalUserPdf: q.isOriginalUserPdf,
        isOfficialTextbookQuestion: q.isOfficialTextbookQuestion,
        bookmarked: userBookmarks.has(q.id),
      };
    });

    res.json({
      total: solved.length,
      countsByLesson,
      questions: solved,
    });
  });

  // =========================================================
  // Practice Session & Submission (Topic-Locked & Pedagogically Ordered)
  // =========================================================
  router.post('/practice/sessions', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const { lessonId, unitId, mode = 'lesson', topicId, onlyUnanswered, semesterId } = req.body ?? {};
    const semFilter = parseSemesterQuery(typeof semesterId === 'string' ? semesterId : undefined);
    const published = store.state.questions.filter((q) => q.publicationStatus === 'published');

    let pool: Question[] = [];
    if (mode === 'topic' || (topicId && mode !== 'mistakes' && mode !== 'bookmarks' && mode !== 'revision')) {
      if (!topicId) {
        return res.status(400).json({ error: 'يجب تحديد الموضوع لبدء تدريب خاص به.' });
      }
      // Strictly questions from THIS topic only, ordered pedagogically
      pool = orderQuestionsPedagogically(published.filter((q) => q.topicId === topicId));
    } else if (mode === 'mistakes') {
      const mistakeIds = new Set(
        buildMistakesList(userId)
          .filter((m) => !m.cleared && (!semFilter || m.question.semesterId === semFilter))
          .map((m) => m.question.id)
      );
      pool = published.filter((q) => mistakeIds.has(q.id));
    } else if (mode === 'bookmarks') {
      const bmIds = new Set(store.state.bookmarks.filter((b) => b.userId === userId).map((b) => b.questionId));
      pool = published.filter((q) => bmIds.has(q.id) && (!semFilter || q.semesterId === semFilter));
    } else if (mode === 'revision') {
      const userAttempts = store.state.attempts.filter((a) => a.userId === userId);
      const qMap = getQuestionMap();
      const dueTopics = new Set<string>();
      for (const { unit, lesson } of getAllLessonsFlat(semFilter)) {
        for (const t of lesson.topics) {
          const m = computeTopicMastery(
            t.id,
            lesson.id,
            unit.id,
            userAttempts,
            qMap,
            Date.now(),
            store.getTopicStudyState(userId, t.id),
            unit.semesterId
          );
          if (m.masteryLevel === 'needs_revision' || (m.nextReviewAt && new Date(m.nextReviewAt).getTime() <= Date.now())) {
            dueTopics.add(t.id);
          }
        }
      }
      pool = published.filter((q) => dueTopics.has(q.topicId) && (!semFilter || q.semesterId === semFilter));
      if (pool.length === 0) {
        pool = published.filter((q) => !semFilter || q.semesterId === semFilter).slice(0, 10);
      }
      pool = orderQuestionsPedagogically(shuffleArray(pool).slice(0, 12));
    } else if (lessonId) {
      pool = orderQuestionsPedagogically(published.filter((q) => q.lessonId === lessonId));
    } else if (unitId) {
      pool = orderQuestionsPedagogically(published.filter((q) => q.unitId === unitId));
    } else {
      pool = orderQuestionsPedagogically(
        published.filter((q) => !semFilter || q.semesterId === semFilter).slice(0, 15)
      );
    }

    if (onlyUnanswered) {
      const answered = new Set(store.state.attempts.filter((a) => a.userId === userId).map((a) => a.questionId));
      const unanswered = pool.filter((q) => !answered.has(q.id));
      if (unanswered.length > 0) pool = unanswered;
    }

    if (pool.length === 0) {
      return res.status(400).json({ error: 'لا توجد أسئلة متاحة لهذه الجلسة حالياً.' });
    }

    const effectiveMode = topicId && mode === 'lesson' ? 'topic' : mode;
    const now = new Date().toISOString();
    const resolvedSem: SemesterId | undefined = semFilter ?? pool[0]?.semesterId;
    const session = {
      id: `ps-${crypto.randomUUID().slice(0, 8)}`,
      userId,
      semesterId: resolvedSem,
      lessonId: lessonId ?? pool[0]?.lessonId,
      unitId: unitId ?? pool[0]?.unitId,
      topicId: effectiveMode === 'topic' ? topicId : undefined,
      mode: effectiveMode,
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
      const wantsAi = useAiFeedback !== false;
      if (wantsAi && isAiAvailable()) {
        const aiRes = await evaluateEssayWithAi(question, text);
        if (aiRes.result) {
          formativeEvaluation = aiRes.result;
        } else {
          // Never silently disguise upstream AI failure as a fake model grade
          return res.status(502).json({
            error: aiRes.error,
            code: 'AI_GRADING_FAILED',
          });
        }
      } else {
        const rubricEval = evaluateEssayWithRubric(question, text);
        const rubricMax = rubricEval.maxScore || 5;
        const pct = rubricMax > 0 ? rubricEval.formativeScore / rubricMax : 0;
        const derivedStatus =
          text.trim().length < 6
            ? ('insufficient' as const)
            : pct >= 0.85
              ? ('correct' as const)
              : pct > 0
                ? ('partial' as const)
                : ('incorrect' as const);
        formativeEvaluation = {
          ...rubricEval,
          status: derivedStatus,
          score: rubricEval.formativeScore,
          correctPoints: rubricEval.strengths,
          missingPoints: rubricEval.gaps,
          mistakes: [],
          explanation: rubricEval.structureFeedback,
          modelAnswer: question.modelAnswerOutline ?? question.explanation,
          aiError: wantsAi && !isAiAvailable()
            ? 'خدمة التصحيح الذكي غير مفعلة حالياً (مفتاح الخدمة غير مضبوط)، فتم عرض تقييم محلي وفق معايير التصحيح.'
            : undefined,
        };
      }
    }

    const validContext: QuestionAttempt['context'] =
      context === 'mistakes_retry' || context === 'revision' || context === 'topic_practice'
        ? context
        : 'practice';

    const attempt: QuestionAttempt = {
      id: `att-${crypto.randomUUID().slice(0, 10)}`,
      userId,
      semesterId: question.semesterId,
      questionId: question.id,
      lessonId: question.lessonId,
      unitId: question.unitId,
      topicId: question.topicId,
      context: validContext,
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
          emitLearningEvent(
            userId,
            session.mode === 'revision'
              ? 'revision_session_completed'
              : session.mode === 'topic'
                ? 'topic_practice_completed'
                : 'lesson_practice_completed',
            { sessionId: session.id, semesterId: session.semesterId ?? question.semesterId, lessonId: session.lessonId, topicId: session.topicId, total: session.questionIds.length }
          );
        }
      }
    }

    emitLearningEvent(userId, 'question_answered', {
      semesterId: question.semesterId,
      questionId: question.id,
      lessonId: question.lessonId,
      topicId: question.topicId,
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
      qMap,
      Date.now(),
      store.getTopicStudyState(userId, question.topicId),
      question.semesterId
    );

    const misconceptionNote = buildMisconceptionNote(question, studentAnswer, evalObj.isCorrect);
    const optionExplanations = buildOptionExplanations(question);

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
      optionExplanations,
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
        error: 'خدمة الشرح الإضافي غير مفعلة حالياً؛ يمكنك الاعتماد على الشرح المعتمد المرفق بالسؤال.',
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
        (a) =>
          new Date(a.createdAt).getTime() > new Date(lastWrong.createdAt).getTime() &&
          a.isCorrect === true &&
          !a.hintUsed
      );
      const found = allLessons.find((x) => x.lesson.id === q.lessonId);
      const topic = found?.lesson.topics.find((t) => t.id === q.topicId);
      items.push({
        question: toPublicQuestion(q, userId, true),
        lastWrongAt: lastWrong.createdAt,
        wrongCount: wrongs.length,
        subsequentCorrectCount: subsequentCorrect.length,
        cleared: subsequentCorrect.length >= 2,
        lessonTitle: found?.lesson.title ?? q.lessonId,
        unitTitle: found?.unit.title ?? q.unitId,
        topicTitle: topic?.title ?? q.topicId,
        semesterTitle: getSemesterTitle(found?.unit.semesterId ?? q.semesterId),
        explanation: q.explanation,
        sourcePageRef: q.sourcePageRef,
        lastStudentAnswer: lastWrong.studentAnswer,
      });
    }
    return items.sort((a, b) => new Date(b.lastWrongAt).getTime() - new Date(a.lastWrongAt).getTime());
  }

  router.get('/mistakes', requireAuth, (req: AuthedRequest, res) => {
    const semFilter = parseSemesterQuery(req.query.semesterId as string | undefined);
    const allItems = buildMistakesList(req.user!.id);
    const items = semFilter ? allItems.filter((i) => i.question.semesterId === semFilter) : allItems;
    res.json({
      openCount: items.filter((i) => !i.cleared).length,
      clearedCount: items.filter((i) => i.cleared).length,
      items,
    });
  });

  router.get('/bookmarks', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const semFilter = parseSemesterQuery(req.query.semesterId as string | undefined);
    const bms = store.state.bookmarks.filter((b) => b.userId === userId);
    const qMap = getQuestionMap();
    const items = bms
      .map((b) => {
        const q = qMap.get(b.questionId);
        if (!q) return null;
        if (semFilter && q.semesterId !== semFilter) return null;
        return {
          createdAt: b.createdAt,
          semesterTitle: getSemesterTitle(q.semesterId),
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
  router.get('/exams/templates', requireAuth, (req, res) => {
    const semParam = req.query.semesterId as string | undefined;
    const templates =
      semParam === 'sem1' || semParam === 'sem2'
        ? store.state.examTemplates.filter((t) => t.semesterId === semParam)
        : semParam === 'all'
          ? store.state.examTemplates.filter((t) => t.semesterId === 'all')
          : store.state.examTemplates;
    res.json({ templates });
  });

  router.get('/exams/attempts', requireAuth, (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const attempts = store.state.examAttempts
      .filter((e) => e.userId === userId)
      .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
      .map((e) => ({
        id: e.id,
        semesterId: e.semesterId ?? (e.examType === 'full_year' ? 'all' : e.config.semesterId ?? 'sem1'),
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

    // Resolve semester scoping strictly so semester exams never mix semesters
    let targetSemesterId: SemesterId | 'all' | undefined;
    if (examType === 'full_year') {
      targetSemesterId = 'all';
    } else if (cfg.semesterId === 'sem1' || cfg.semesterId === 'sem2') {
      targetSemesterId = cfg.semesterId;
    } else if (cfg.unitIds && cfg.unitIds.length > 0) {
      const unitSems = Array.from(
        new Set(
          cfg.unitIds
            .map((uid) => store.state.curriculum.units.find((u) => u.id === uid)?.semesterId)
            .filter(Boolean) as SemesterId[]
        )
      );
      targetSemesterId = unitSems.length === 1 ? unitSems[0] : 'all';
    } else if (cfg.lessonIds && cfg.lessonIds.length > 0) {
      const firstLesson = getAllLessonsFlat().find((x) => x.lesson.id === cfg.lessonIds![0]);
      targetSemesterId = firstLesson?.unit.semesterId ?? 'sem1';
    } else if (cfg.topicIds && cfg.topicIds.length > 0) {
      const firstTopic = getAllTopicsFlat().find((x) => x.topic.id === cfg.topicIds![0]);
      targetSemesterId = firstTopic?.unit.semesterId ?? 'sem1';
    } else if (examType === 'semester' || examType === 'analytical') {
      targetSemesterId = 'sem1';
    }

    let pool = store.state.questions.filter(
      (q) => q.publicationStatus === 'published' && q.verificationStatus !== 'rejected'
    );

    if (targetSemesterId === 'sem1' || targetSemesterId === 'sem2') {
      pool = pool.filter((q) => q.semesterId === targetSemesterId);
    }
    if (cfg.unitIds && cfg.unitIds.length > 0) {
      pool = pool.filter((q) => cfg.unitIds!.includes(q.unitId));
    }
    if (cfg.lessonIds && cfg.lessonIds.length > 0) {
      pool = pool.filter((q) => cfg.lessonIds!.includes(q.lessonId));
    }
    if (cfg.topicIds && cfg.topicIds.length > 0) {
      pool = pool.filter((q) => cfg.topicIds!.includes(q.topicId));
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
      const mistakeIds = new Set(
        buildMistakesList(userId)
          .filter((m) => !m.cleared && (!targetSemesterId || targetSemesterId === 'all' || m.question.semesterId === targetSemesterId))
          .map((m) => m.question.id)
      );
      const mPool = pool.filter((q) => mistakeIds.has(q.id));
      if (mPool.length >= 3) pool = mPool;
    }

    let selected: Question[];
    if (examType === 'full_year') {
      const sems: SemesterId[] =
        cfg.semesterIds && cfg.semesterIds.length > 0 ? cfg.semesterIds : ['sem1', 'sem2'];
      selected = selectBalancedFullYearExamQuestions(pool, sems, questionCount);
    } else {
      const activeUnits =
        cfg.unitIds && cfg.unitIds.length > 0
          ? cfg.unitIds
          : targetSemesterId === 'sem1' || targetSemesterId === 'sem2'
            ? store.state.curriculum.units.filter((u) => u.semesterId === targetSemesterId).map((u) => u.id)
            : Array.from(new Set(pool.map((q) => q.unitId)));
      selected = selectBalancedExamQuestions(pool, activeUnits, questionCount);
    }

    if (selected.length === 0) {
      return res.status(400).json({ error: 'لا توجد أسئلة مطابقة لمعايير الاختبار المختارة.' });
    }

    const now = Date.now();
    const title =
      cfg.title?.trim() ||
      (examType === 'full_year'
        ? 'اختبار العام الدراسي الشامل'
        : examType === 'semester'
          ? `اختبار ${getSemesterTitle(targetSemesterId === 'sem2' ? 'sem2' : 'sem1')} الشامل`
          : examType === 'unit'
            ? 'اختبار وحدة دراسية'
            : examType === 'lesson'
              ? 'تقييم درس'
              : examType === 'revision'
                ? 'اختبار مراجعة الأخطاء'
                : examType === 'analytical'
                  ? 'اختبار تحليلي متقدم'
                  : 'اختبار مخصص');

    const attempt: ExamAttempt = {
      id: `ex-${crypto.randomUUID().slice(0, 10)}`,
      userId,
      semesterId: targetSemesterId ?? 'sem1',
      title,
      examType,
      config: {
        title,
        examType,
        semesterId: targetSemesterId === 'sem1' || targetSemesterId === 'sem2' ? targetSemesterId : undefined,
        semesterIds: examType === 'full_year' ? ['sem1', 'sem2'] : undefined,
        unitIds: cfg.unitIds,
        lessonIds: cfg.lessonIds,
        topicIds: cfg.topicIds,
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

    const enrichedAttempt =
      attempt.status === 'submitted' && attempt.result
        ? {
            ...attempt,
            result: {
              ...attempt.result,
              reviews: attempt.result.reviews.map((rev) =>
                enrichExamReview(rev, qMap.get(rev.questionId))
              ),
            },
          }
        : { ...attempt, result: undefined };

    res.json({
      attempt: enrichedAttempt,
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

  router.post('/exams/attempts/:id/submit', requireAuth, (req: AuthedRequest, res) => {
    const attempt = store.state.examAttempts.find((e) => e.id === req.params.id);
    if (!attempt) return res.status(404).json({ error: 'الاختبار غير موجود.' });
    if (attempt.userId !== req.user!.id) {
      return res.status(403).json({ error: 'غير مصرح بتسليم هذا الاختبار.' });
    }
    if (attempt.status === 'submitted') {
      return res.json({ attempt });
    }

    const qMap = getQuestionMap();
    const submittedAt = new Date().toISOString();
    const topicTitles = new Map(getAllTopicsFlat().map((x) => [x.topic.id, x.topic.title]));

    let objectiveTotal = 0;
    let objectiveCorrect = 0;
    let objectiveIncorrect = 0;
    let objectiveUnanswered = 0;
    let essayTotal = 0;
    let essayAnswered = 0;

    const semesterStats = new Map<SemesterId, { total: number; correct: number }>();
    const unitStats = new Map<string, { total: number; correct: number }>();
    const topicStats = new Map<string, { total: number; correct: number }>();
    const typeStats = new Map<string, { total: number; correct: number }>();
    const lessonWrongCounts = new Map<string, number>();
    const topicWrongCounts = new Map<string, number>();
    const reviews: ExamResultQuestionReview[] = [];

    for (const qId of attempt.questionIds) {
      const q = qMap.get(qId);
      if (!q) continue;
      const qSem: SemesterId = q.semesterId ?? (q.unitId.startsWith('s2-') ? 'sem2' : 'sem1');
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
          topicWrongCounts.set(q.topicId, (topicWrongCounts.get(q.topicId) ?? 0) + 1);
        } else {
          const ev = evaluateObjectiveAnswer(q, ans);
          isCorrect = Boolean(ev.isCorrect);
          if (isCorrect) objectiveCorrect++;
          else {
            objectiveIncorrect++;
            lessonWrongCounts.set(q.lessonId, (lessonWrongCounts.get(q.lessonId) ?? 0) + 1);
            topicWrongCounts.set(q.topicId, (topicWrongCounts.get(q.topicId) ?? 0) + 1);
          }
        }

        const semS = semesterStats.get(qSem) ?? { total: 0, correct: 0 };
        semS.total++;
        if (isCorrect) semS.correct++;
        semesterStats.set(qSem, semS);

        const uS = unitStats.get(q.unitId) ?? { total: 0, correct: 0 };
        uS.total++;
        if (isCorrect) uS.correct++;
        unitStats.set(q.unitId, uS);

        const tpS = topicStats.get(q.topicId) ?? { total: 0, correct: 0 };
        tpS.total++;
        if (isCorrect) tpS.correct++;
        topicStats.set(q.topicId, tpS);

        const tS = typeStats.get(q.type) ?? { total: 0, correct: 0 };
        tS.total++;
        if (isCorrect) tS.correct++;
        typeStats.set(q.type, tS);

        store.state.attempts.push({
          id: `att-${crypto.randomUUID().slice(0, 10)}`,
          userId: attempt.userId,
          semesterId: qSem,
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

      reviews.push(
        enrichExamReview(
          {
            questionId: q.id,
            semesterId: qSem,
            unitId: q.unitId,
            lessonId: q.lessonId,
            topicId: q.topicId,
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
          },
          q
        )
      );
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
      bySemester: (['sem1', 'sem2'] as SemesterId[])
        .filter((sId) => semesterStats.has(sId))
        .map((sId) => {
          const st = semesterStats.get(sId)!;
          return {
            semesterId: sId,
            semesterTitle: getSemesterTitle(sId),
            total: st.total,
            correct: st.correct,
            percent: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
          };
        }),
      byUnit: store.state.curriculum.units
        .filter((u) => unitStats.has(u.id))
        .map((u) => {
          const st = unitStats.get(u.id)!;
          return {
            unitId: u.id,
            unitTitle: u.title,
            semesterId: u.semesterId,
            total: st.total,
            correct: st.correct,
            percent: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
          };
        }),
      byTopic: Array.from(topicStats.entries()).map(([topicId, st]) => ({
        topicId,
        topicTitle: topicTitles.get(topicId) ?? topicId,
        total: st.total,
        correct: st.correct,
        percent: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
      })),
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
      weakTopicIds: Array.from(topicWrongCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([tId]) => tId),
      reviews,
    };

    emitLearningEvent(
      attempt.userId,
      attempt.examType === 'full_year'
        ? 'full_year_exam_completed'
        : attempt.examType === 'semester'
          ? 'semester_exam_completed'
          : 'unit_exam_completed',
      {
        examAttemptId: attempt.id,
        semesterId: attempt.semesterId,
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
    const semFilter = parseSemesterQuery(req.query.semesterId as string | undefined);
    const allUserAttempts = store.state.attempts.filter((a) => a.userId === userId);
    const userAttempts = semFilter
      ? allUserAttempts.filter((a) => (a.semesterId ?? (a.unitId.startsWith('s2-') ? 'sem2' : 'sem1')) === semFilter)
      : allUserAttempts;
    const objAttempts = userAttempts.filter((a) => a.isCorrect !== null);
    const qMap = getQuestionMap();
    const allLessons = getAllLessonsFlat(semFilter);
    const activeUnits = store.state.curriculum.units.filter((u) => !semFilter || u.semesterId === semFilter);

    const bySemester = store.state.curriculum.semesters.map((sem) => {
      const semUnits = store.state.curriculum.units.filter((u) => u.semesterId === sem.id && u.published);
      const semLessons = semUnits.flatMap((u) => u.lessons.filter((l) => l.published));
      const semAttempts = allUserAttempts.filter(
        (a) => (a.semesterId ?? (a.unitId.startsWith('s2-') ? 'sem2' : 'sem1')) === sem.id
      );
      const semObj = semAttempts.filter((a) => a.isCorrect !== null);
      const semCorrect = semObj.filter((a) => a.isCorrect === true).length;
      const semTopicsFlat = getAllTopicsFlat(sem.id).filter((x) => x.topic.published !== false);
      const semMs = semTopicsFlat.map((x) =>
        computeTopicMastery(x.topic.id, x.lesson.id, x.unit.id, allUserAttempts, qMap, Date.now(), store.getTopicStudyState(userId, x.topic.id), sem.id)
      );
      const semMsMap = new Map(semMs.map((m) => [m.topicId, m]));
      const completedLessons = semLessons.filter((l) => {
        const ms = l.topics
          .filter((t) => t.published !== false)
          .map((t) => semMsMap.get(t.id))
          .filter(Boolean);
        return ms.length > 0 && ms.every((m) => m!.masteryLevel === 'mastered');
      }).length;
      const semQs = store.state.questions.filter(
        (q) => q.publicationStatus === 'published' && q.semesterId === sem.id
      );
      const answeredQuestions = new Set(semAttempts.map((a) => a.questionId)).size;
      const contentCompletedTopics = semMs.filter((m) => m.contentCompleted).length;
      const masteredTopics = semMs.filter((m) => m.learningState === 'mastered').length;
      const completionPercent =
        semTopicsFlat.length > 0
          ? Math.round(((contentCompletedTopics + masteredTopics) / (semTopicsFlat.length * 2)) * 100)
          : 0;
      const openMistakesForSem = Array.from(qMap.values()).filter((q) => {
        if (q.semesterId !== sem.id) return false;
        const qAttempts = semAttempts.filter((a) => a.questionId === q.id && a.isCorrect !== null);
        if (qAttempts.length === 0) return false;
        return qAttempts[qAttempts.length - 1].isCorrect === false;
      }).length;
      return {
        id: sem.id,
        order: sem.order,
        title: sem.title,
        shortTitle: sem.shortTitle,
        officialPartLabel: sem.officialPartLabel,
        totalUnits: semUnits.length,
        totalLessons: semLessons.length,
        completedLessons,
        totalTopics: semTopicsFlat.length,
        studiedTopics: semMs.filter((m) => m.learningState !== 'not_started').length,
        contentCompletedTopics,
        masteredTopics,
        totalQuestions: semQs.length,
        answeredQuestions,
        totalAttempts: semAttempts.length,
        accuracyPercent: semObj.length > 0 ? Math.round((semCorrect / semObj.length) * 100) : 0,
        completionPercent,
        mistakesOpenCount: openMistakesForSem,
      };
    });

    const byUnit = activeUnits.map((u) => {
      const a = objAttempts.filter((x) => x.unitId === u.id);
      const correct = a.filter((x) => x.isCorrect === true).length;
      const independent = a.filter((x) => x.isCorrect === true && !x.hintUsed).length;
      return {
        unitId: u.id,
        semesterId: u.semesterId,
        semesterTitle: getSemesterTitle(u.semesterId),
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
      const activeTopics = lesson.topics.filter((t) => t.published !== false);
      const topicMs = activeTopics.map((t) =>
        computeTopicMastery(t.id, lesson.id, unit.id, allUserAttempts, qMap, Date.now(), store.getTopicStudyState(userId, t.id), unit.semesterId)
      );
      return {
        semesterId: unit.semesterId,
        semesterTitle: getSemesterTitle(unit.semesterId),
        lessonId: lesson.id,
        unitId: unit.id,
        unitOrder: unit.order,
        title: lesson.title,
        attempts: a.length,
        correct,
        accuracyPercent: a.length > 0 ? Math.round((correct / a.length) * 100) : 0,
        topicsTotal: activeTopics.length,
        topicsStudied: topicMs.filter((m) => m.learningState !== 'not_started').length,
        topicsContentCompleted: topicMs.filter((m) => m.contentCompleted).length,
        topicsMastered: topicMs.filter((m) => m.learningState === 'mastered').length,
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
      lesson.topics
        .filter((t) => t.published !== false)
        .map((t) => ({
          semesterId: unit.semesterId,
          semesterTitle: getSemesterTitle(unit.semesterId),
          topicId: t.id,
          topicTitle: t.title,
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          mastery: computeTopicMastery(
            t.id,
            lesson.id,
            unit.id,
            allUserAttempts,
            qMap,
            Date.now(),
            store.getTopicStudyState(userId, t.id),
            unit.semesterId
          ),
        }))
    );

    const gradedEssays = userAttempts.filter((a) => a.formativeFeedback);
    const byStatus = { correct: 0, partial: 0, incorrect: 0, insufficient: 0 };
    let pctSum = 0;
    for (const ea of gradedEssays) {
      const fb = ea.formativeFeedback!;
      const maxS = fb.maxScore > 0 ? fb.maxScore : 1;
      const sc = typeof fb.score === 'number' ? fb.score : fb.formativeScore;
      pctSum += Math.max(0, Math.min(100, (sc / maxS) * 100));
      if (fb.status && fb.status in byStatus) {
        byStatus[fb.status]++;
      } else if (sc / maxS >= 0.85) {
        byStatus.correct++;
      } else if (sc > 0) {
        byStatus.partial++;
      } else {
        byStatus.insufficient++;
      }
    }
    const essayStats = {
      gradedCount: gradedEssays.length,
      avgScorePercent: gradedEssays.length > 0 ? Math.round(pctSum / gradedEssays.length) : 0,
      byStatus,
    };

    res.json({
      semesterFilter: semFilter ?? 'all',
      totalAttempts: userAttempts.length,
      objectiveAttempts: objAttempts.length,
      hintedAttempts: userAttempts.filter((a) => a.hintUsed).length,
      overallAccuracyPercent:
        objAttempts.length > 0
          ? Math.round((objAttempts.filter((a) => a.isCorrect).length / objAttempts.length) * 100)
          : 0,
      totalTopics: topicList.length,
      studiedTopics: topicList.filter((t) => t.mastery.learningState !== 'not_started').length,
      contentCompletedTopics: topicList.filter((t) => t.mastery.contentCompleted).length,
      masteredTopics: topicList.filter((t) => t.mastery.learningState === 'mastered').length,
      bySemester,
      byUnit,
      byLesson,
      byType,
      essayStats,
      strongTopics: topicList
        .filter((t) => t.mastery.attemptsCount > 0 && t.mastery.accuracyPercent >= 75)
        .sort((a, b) => b.mastery.accuracyPercent - a.mastery.accuracyPercent)
        .slice(0, 6),
      weakTopics: topicList
        .filter((t) => t.mastery.attemptsCount > 0 && t.mastery.accuracyPercent < 75)
        .sort((a, b) => a.mastery.accuracyPercent - b.mastery.accuracyPercent)
        .slice(0, 6),
      recentEvents: store.state.learningEvents.filter((e) => e.userId === userId).slice(0, 15),
    });
  });

  // =========================================================
  // User Settings
  // =========================================================
  router.get('/settings', requireAuth, (req: AuthedRequest, res) => {
    res.json({
      settings: store.state.settings[req.user!.id] ?? { theme: 'light', fontScale: 1, highContrast: false },
      storageMode: store.storageMode,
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
  // Admin Endpoints (Strictly Role-Protected + Full Audit Log)
  // =========================================================
  router.get('/admin/overview', requireAdmin, (_req, res) => {
    const qs = store.state.questions;
    const allLessons = getAllLessonsFlat();
    const allTopics = getAllTopicsFlat();

    const byLesson = allLessons.map(({ unit, lesson }) => {
      const lQs = qs.filter((q) => q.lessonId === lesson.id);
      const orig = lQs.filter((q) => q.isOriginalUserPdf);
      const officialTb = lQs.filter((q) => q.isOfficialTextbookQuestion);
      const extra = lQs.filter((q) => !q.isOriginalUserPdf && !q.isOfficialTextbookQuestion && q.sourceClassification !== 'moe_assessment_book');
      const assess = lQs.filter((q) => q.sourceClassification === 'moe_assessment_book');
      return {
        semesterId: unit.semesterId,
        semesterTitle: getSemesterTitle(unit.semesterId),
        unitId: unit.id,
        unitOrder: unit.order,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        topicsCount: lesson.topics.length,
        published: lesson.published,
        originalCount: orig.length,
        officialTextbookCount: officialTb.length,
        additionalCount: extra.length,
        assessmentCount: assess.length,
        totalCount: lQs.length,
        needsReviewCount: lQs.filter(
          (q) => q.verificationStatus === 'needs_review' || q.verificationStatus === 'conflict_flagged'
        ).length,
        mcqCount: lQs.filter((q) => q.type === 'mcq').length,
        tfCount: lQs.filter((q) => q.type === 'true_false').length,
        fillCount: lQs.filter((q) => q.type === 'fill_blank').length,
        essayCount: lQs.filter((q) => q.type === 'essay').length,
      };
    });

    const bySemester = store.state.curriculum.semesters.map((sem) => {
      const sUnits = store.state.curriculum.units.filter((u) => u.semesterId === sem.id);
      const sLessons = sUnits.flatMap((u) => u.lessons);
      const sTopics = sLessons.flatMap((l) => l.topics);
      const sQs = qs.filter((q) => q.semesterId === sem.id);
      return {
        id: sem.id,
        title: sem.title,
        totalUnits: sUnits.length,
        totalLessons: sLessons.length,
        totalTopics: sTopics.length,
        totalQuestions: sQs.length,
        originalQuestions: sQs.filter((q) => q.isOriginalUserPdf).length,
        officialTextbookQuestions: sQs.filter((q) => q.isOfficialTextbookQuestion).length,
        additionalQuestions: sQs.filter(
          (q) => q.sourceClassification === 'derived_supplementary' || q.sourceClassification === 'ai_generated'
        ).length,
        assessmentQuestions: sQs.filter((q) => q.sourceClassification === 'moe_assessment_book').length,
      };
    });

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
        totalUnits: store.state.curriculum.units.length,
        totalLessons: allLessons.length,
        totalTopics: allTopics.length,
        unpublishedTopicsCount: allTopics.filter((x) => x.topic.published === false).length,
        totalOriginalQuestions: qs.filter((q) => q.isOriginalUserPdf).length,
        targetOriginalQuestions: 168,
        totalOfficialTextbookQuestions: qs.filter((q) => q.isOfficialTextbookQuestion).length,
        totalAdditionalQuestions: qs.filter(
          (q) => q.sourceClassification === 'derived_supplementary' || q.sourceClassification === 'ai_generated'
        ).length,
        totalAssessmentQuestions: qs.filter((q) => q.sourceClassification === 'moe_assessment_book').length,
        totalPublished: qs.filter((q) => q.publicationStatus === 'published').length,
        reviewQueueCount: qs.filter((q) => q.publicationStatus === 'review_queue').length,
        verifiedAnswersCount: qs.filter((q) => q.verificationStatus === 'verified').length,
        needsReviewCount: qs.filter((q) => q.verificationStatus === 'needs_review').length,
        conflictFlaggedCount: qs.filter((q) => q.verificationStatus === 'conflict_flagged').length,
        openConflictsCount: store.state.conflicts.filter((c) => c.status !== 'resolved').length,
        duplicateWarnings: duplicateWarnings.slice(0, 20),
        bySemester,
        byLesson,
      },
      analytics: {
        activeLearners: new Set(attempts.map((a) => a.userId)).size,
        registeredStudents: store.state.users.filter((u) => u.role === 'student' && !u.isDemo).length,
        totalAttempts: attempts.length,
        overallAccuracyPercent:
          objAttempts.length > 0
            ? Math.round((objAttempts.filter((a) => a.isCorrect).length / objAttempts.length) * 100)
            : 0,
        submittedExamsCount: store.state.examAttempts.filter((e) => e.status === 'submitted').length,
      },
      storageMode: store.storageMode,
      sources: store.state.sources,
      conflicts: store.state.conflicts,
      aiAvailable: isAiAvailable(),
    });
  });

  // Full Curriculum & Topic Content Editor endpoints
  router.get('/admin/curriculum', requireAdmin, (req, res) => {
    const semFilter = parseSemesterQuery(req.query.semesterId as string | undefined);
    const semesters = store.state.curriculum.semesters.filter((s) => !semFilter || s.id === semFilter);
    const units = store.state.curriculum.units.filter((u) => !semFilter || u.semesterId === semFilter);
    res.json({ curriculum: { ...store.state.curriculum, semesters, units } });
  });

  router.patch('/admin/lessons/:lessonId', requireAdmin, (req: AuthedRequest, res) => {
    const found = getAllLessonsFlat().find((x) => x.lesson.id === req.params.lessonId);
    if (!found) return res.status(404).json({ error: 'الدرس غير موجود.' });
    const lesson = found.lesson;
    const allowed: Array<keyof Lesson> = ['title', 'summary', 'objectives', 'estimatedMinutes', 'published'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        (lesson as unknown as Record<string, unknown>)[key] = req.body[key];
      }
    }
    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'LESSON_UPDATED',
      entityType: 'Lesson',
      entityId: lesson.id,
      summary: `تحديث بيانات الدرس: ${lesson.title}`,
    });
    store.save();
    res.json({ lesson });
  });

  router.post('/admin/lessons/:lessonId/topics', requireAdmin, (req: AuthedRequest, res) => {
    const found = getAllLessonsFlat().find((x) => x.lesson.id === req.params.lessonId);
    if (!found) return res.status(404).json({ error: 'الدرس غير موجود.' });
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (title.length < 2) return res.status(400).json({ error: 'عنوان الموضوع مطلوب.' });

    const newTopic: Topic = {
      id: `${found.lesson.id}-t-${crypto.randomUUID().slice(0, 6)}`,
      semesterId: found.unit.semesterId,
      lessonId: found.lesson.id,
      order: found.lesson.topics.length + 1,
      title,
      estimatedMinutes: Number(req.body?.estimatedMinutes) || 5,
      intro: typeof req.body?.intro === 'string' ? req.body.intro : '',
      learningOutcome: typeof req.body?.learningOutcome === 'string' ? req.body.learningOutcome : '',
      sections: Array.isArray(req.body?.sections) ? req.body.sections : [],
      definitions: Array.isArray(req.body?.definitions) ? req.body.definitions : [],
      keyFacts: Array.isArray(req.body?.keyFacts) ? req.body.keyFacts : [],
      keyDates: Array.isArray(req.body?.keyDates) ? req.body.keyDates : [],
      keyFigures: Array.isArray(req.body?.keyFigures) ? req.body.keyFigures : [],
      keyPlaces: Array.isArray(req.body?.keyPlaces) ? req.body.keyPlaces : [],
      causeEffect: Array.isArray(req.body?.causeEffect) ? req.body.causeEffect : [],
      comparisonTables: Array.isArray(req.body?.comparisonTables) ? req.body.comparisonTables : [],
      rememberPoints: Array.isArray(req.body?.rememberPoints) ? req.body.rememberPoints : [],
      sourceDocumentId: String(
        req.body?.sourceDocumentId ||
          (found.unit.semesterId === 'sem2' ? 'src-moe-student-book-part2' : 'src-user-supplementary')
      ),
      sourcePageRef: String(req.body?.sourcePageRef || 'إضافة إدارية'),
      coverageStatus: 'partial',
      published: req.body?.published !== false,
    };
    found.lesson.topics.push(newTopic);
    found.lesson.estimatedMinutes = found.lesson.topics.reduce((sum, t) => sum + (t.estimatedMinutes ?? 5), 0);

    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'TOPIC_CREATED',
      entityType: 'Topic',
      entityId: newTopic.id,
      summary: `إضافة موضوع جديد «${newTopic.title}» للدرس ${found.lesson.title}`,
    });
    store.save();
    res.status(201).json({ topic: newTopic });
  });

  router.patch('/admin/topics/:topicId', requireAdmin, (req: AuthedRequest, res) => {
    const found = getAllTopicsFlat().find((x) => x.topic.id === req.params.topicId);
    if (!found) return res.status(404).json({ error: 'الموضوع غير موجود.' });
    const topic = found.topic;
    const allowed: Array<keyof Topic> = [
      'title',
      'order',
      'estimatedMinutes',
      'intro',
      'learningOutcome',
      'sections',
      'definitions',
      'keyFacts',
      'keyDates',
      'keyFigures',
      'keyPlaces',
      'causeEffect',
      'comparisonTables',
      'rememberPoints',
      'sourcePageRef',
      'published',
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        (topic as unknown as Record<string, unknown>)[key] = req.body[key];
      }
    }
    found.lesson.estimatedMinutes = found.lesson.topics.reduce((sum, t) => sum + (t.estimatedMinutes ?? 5), 0);
    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'TOPIC_CONTENT_UPDATED',
      entityType: 'Topic',
      entityId: topic.id,
      summary: `تحديث محتوى الموضوع: ${topic.title}`,
    });
    store.save();
    res.json({ topic });
  });

  router.post('/admin/lessons/:lessonId/topics/reorder', requireAdmin, (req: AuthedRequest, res) => {
    const found = getAllLessonsFlat().find((x) => x.lesson.id === req.params.lessonId);
    if (!found) return res.status(404).json({ error: 'الدرس غير موجود.' });
    const orderedIds = Array.isArray(req.body?.topicIds) ? (req.body.topicIds as string[]) : [];
    if (orderedIds.length !== found.lesson.topics.length) {
      return res.status(400).json({ error: 'قائمة ترتيب الموضوعات غير مكتملة.' });
    }
    const map = new Map(found.lesson.topics.map((t) => [t.id, t]));
    const reordered: Topic[] = [];
    for (let i = 0; i < orderedIds.length; i++) {
      const t = map.get(orderedIds[i]);
      if (!t) return res.status(400).json({ error: 'معرّف موضوع غير صالح.' });
      reordered.push({ ...t, order: i + 1 });
    }
    found.lesson.topics = reordered;
    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'TOPICS_REORDERED',
      entityType: 'Lesson',
      entityId: found.lesson.id,
      summary: `إعادة ترتيب موضوعات الدرس: ${found.lesson.title}`,
    });
    store.save();
    res.json({ topics: reordered });
  });

  // Question management with full filters & relationship validation
  router.get('/admin/questions', requireAdmin, (req, res) => {
    const { semesterId, status, unitId, lessonId, topicId, type, difficulty, source, search } = req.query as Record<
      string,
      string | undefined
    >;
    const semFilter = parseSemesterQuery(semesterId);
    let list = [...store.state.questions];
    if (semFilter) list = list.filter((q) => q.semesterId === semFilter);
    if (status === 'review_queue') list = list.filter((q) => q.publicationStatus === 'review_queue');
    else if (status === 'needs_review') {
      list = list.filter((q) => q.verificationStatus === 'needs_review' || q.verificationStatus === 'conflict_flagged');
    } else if (status === 'published') list = list.filter((q) => q.publicationStatus === 'published');
    else if (status === 'archived') list = list.filter((q) => q.publicationStatus === 'archived');
    if (unitId) list = list.filter((q) => q.unitId === unitId);
    if (lessonId) list = list.filter((q) => q.lessonId === lessonId);
    if (topicId) list = list.filter((q) => q.topicId === topicId);
    if (type) list = list.filter((q) => q.type === type);
    if (difficulty) list = list.filter((q) => q.difficulty === difficulty);
    if (source === 'original') list = list.filter((q) => q.isOriginalUserPdf);
    else if (source === 'official_textbook') list = list.filter((q) => q.isOfficialTextbookQuestion);
    else if (source === 'additional') list = list.filter((q) => !q.isOriginalUserPdf && !q.isOfficialTextbookQuestion);
    if (search && search.trim()) {
      const needle = normalizeArabic(search.trim());
      list = list.filter((q) => normalizeArabic(q.prompt).includes(needle) || q.id.includes(search.trim()));
    }
    res.json({ total: list.length, questions: list });
  });

  router.post('/admin/questions', requireAdmin, (req: AuthedRequest, res) => {
    const body = req.body ?? {};
    if (!body.prompt || !body.lessonId || !body.unitId || !body.type || body.correctAnswer === undefined) {
      return res.status(400).json({ error: 'حقول السؤال الأساسية مطلوبة (النص، الوحدة، الدرس، النوع، الإجابة الصحيحة).' });
    }
    const unitId = String(body.unitId);
    const lessonId = String(body.lessonId);
    const topicId = String(body.topicId || `${lessonId}-t1`);
    const requestedSem = parseSemesterQuery(body.semesterId);
    const linkErr = validateCurriculumLink(unitId, lessonId, topicId, requestedSem);
    if (linkErr) return res.status(400).json({ error: linkErr });
    const targetUnit = store.state.curriculum.units.find((u) => u.id === unitId)!;

    const now = new Date().toISOString();
    const q: Question = {
      id: `adm-${crypto.randomUUID().slice(0, 8)}`,
      curriculumId: store.state.curriculum.id,
      semesterId: targetUnit.semesterId,
      unitId,
      lessonId,
      topicId,
      type: body.type,
      prompt: String(body.prompt).trim(),
      originalText: String(body.prompt).trim(),
      options: Array.isArray(body.options) ? body.options : undefined,
      correctAnswer: body.correctAnswer,
      acceptedAnswers: Array.isArray(body.acceptedAnswers) ? body.acceptedAnswers : undefined,
      hint: String(body.hint || 'راجع شرح الموضوع المرتبط بالسؤال.'),
      explanation: String(body.explanation || ''),
      conceptNote: String(body.conceptNote || ''),
      reinforcementNote: String(body.reinforcementNote || ''),
      difficulty: body.difficulty || 'intermediate',
      skill: body.skill || 'understanding',
      sourceClassification: body.sourceClassification || (targetUnit.semesterId === 'sem2' ? 'moe_student_book' : 'moe_assessment_book'),
      sourceDocumentId: String(
        body.sourceDocumentId ||
          (targetUnit.semesterId === 'sem2' ? 'src-moe-student-book-part2' : 'src-user-supplementary')
      ),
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
      summary: `إضافة سؤال جديد للموضوع ${q.topicId}`,
      after: { id: q.id, prompt: q.prompt },
    });
    store.save();
    res.status(201).json({ question: q });
  });

  router.patch('/admin/questions/:id', requireAdmin, (req: AuthedRequest, res) => {
    const q = store.state.questions.find((x) => x.id === req.params.id);
    if (!q) return res.status(404).json({ error: 'السؤال غير موجود.' });

    const nextUnitId = req.body.unitId !== undefined ? String(req.body.unitId) : q.unitId;
    const nextLessonId = req.body.lessonId !== undefined ? String(req.body.lessonId) : q.lessonId;
    const nextTopicId = req.body.topicId !== undefined ? String(req.body.topicId) : q.topicId;
    if (nextUnitId !== q.unitId || nextLessonId !== q.lessonId || nextTopicId !== q.topicId) {
      const linkErr = validateCurriculumLink(nextUnitId, nextLessonId, nextTopicId);
      if (linkErr) return res.status(400).json({ error: linkErr });
      const nextUnit = store.state.curriculum.units.find((u) => u.id === nextUnitId)!;
      q.semesterId = nextUnit.semesterId;
      q.unitId = nextUnitId;
      q.lessonId = nextLessonId;
      q.topicId = nextTopicId;
    }

    const before = {
      prompt: q.prompt,
      topicId: q.topicId,
      publicationStatus: q.publicationStatus,
      verificationStatus: q.verificationStatus,
    };
    const allowed: Array<keyof Question> = [
      'prompt',
      'hint',
      'explanation',
      'conceptNote',
      'reinforcementNote',
      'correctAnswer',
      'acceptedAnswers',
      'difficulty',
      'skill',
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
    q.updatedAt = new Date().toISOString();
    store.logAudit({
      actorId: req.user!.id,
      actorName: req.user!.displayName,
      action: 'QUESTION_UPDATED',
      entityType: 'Question',
      entityId: q.id,
      summary: `تعديل بيانات السؤال ${q.id}`,
      before,
      after: {
        prompt: q.prompt,
        topicId: q.topicId,
        publicationStatus: q.publicationStatus,
        verificationStatus: q.verificationStatus,
      },
    });
    store.save();
    res.json({ question: q });
  });

  router.post('/admin/ai/generate-draft', requireAdmin, rateLimit(10, 60_000), async (req: AuthedRequest, res) => {
    const { lessonId, topicId, skill = 'inference', difficulty = 'intermediate' } = req.body ?? {};
    const found = getAllLessonsFlat().find((x) => x.lesson.id === lessonId);
    if (!found) return res.status(404).json({ error: 'الدرس غير موجود.' });
    if (!isAiAvailable()) {
      return res.status(503).json({ error: 'خدمة التوليد الذكي غير مهيأة على الخادم حالياً.' });
    }
    const draft = await generateQuestionDraftForReview(found.lesson, topicId, skill, difficulty);
    if (!draft) {
      return res.status(502).json({ error: 'تعذر توليد مسودة سؤال الآن.' });
    }
    const now = new Date().toISOString();
    const resolvedTopicId = topicId || found.lesson.topics[0]?.id || `${found.lesson.id}-t1`;
    const q: Question = {
      id: `ai-${crypto.randomUUID().slice(0, 8)}`,
      curriculumId: store.state.curriculum.id,
      semesterId: found.unit.semesterId,
      unitId: found.unit.id,
      lessonId: found.lesson.id,
      topicId: resolvedTopicId,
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
      sourceDocumentId: found.unit.semesterId === 'sem2' ? 'src-moe-student-book-part2' : 'src-user-supplementary',
      sourcePageRef: `مسودة ذكية مرتبطة بـ ${found.lesson.sourcePages}`,
      answerProvenance: 'generated_suggestion_rubric',
      verificationStatus: 'needs_review',
      publicationStatus: 'review_queue',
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

  router.get('/admin/export/questions.json', requireAdmin, (req, res) => {
    const semFilter = parseSemesterQuery(req.query.semesterId as string | undefined);
    const list = semFilter ? store.state.questions.filter((q) => q.semesterId === semFilter) : store.state.questions;
    res.setHeader('Content-Disposition', `attachment; filename="national-history-questions${semFilter ? `-${semFilter}` : ''}.json"`);
    res.json({
      exportedAt: new Date().toISOString(),
      curriculumId: store.state.curriculum.id,
      semesterFilter: semFilter ?? 'all',
      total: list.length,
      questions: list,
    });
  });

  router.get('/admin/export/questions.csv', requireAdmin, (req, res) => {
    const semFilter = parseSemesterQuery(req.query.semesterId as string | undefined);
    const list = semFilter ? store.state.questions.filter((q) => q.semesterId === semFilter) : store.state.questions;
    const escapeCsv = (v: unknown) => `"${String(v ?? '').replaceAll('"', '""')}"`;
    const headers = [
      'id',
      'semesterId',
      'unitId',
      'lessonId',
      'topicId',
      'type',
      'difficulty',
      'skill',
      'sourceClassification',
      'sourcePageRef',
      'verificationStatus',
      'publicationStatus',
      'prompt',
    ];
    const rows = list.map((q) =>
      headers.map((h) => escapeCsv((q as unknown as Record<string, unknown>)[h])).join(',')
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="national-history-questions${semFilter ? `-${semFilter}` : ''}.csv"`);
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
      const topicId = raw.topicId || `${raw.lessonId}-t1`;
      const requestedSem = parseSemesterQuery(raw.semesterId);
      const linkErr = validateCurriculumLink(raw.unitId, raw.lessonId, topicId, requestedSem);
      if (linkErr) {
        errors.push(`صف ${idx + 1}: ${linkErr}`);
        return;
      }
      const targetUnit = store.state.curriculum.units.find((u) => u.id === raw.unitId)!;
      const id = raw.id && !existingIds.has(raw.id) ? raw.id : `imp-${crypto.randomUUID().slice(0, 8)}`;
      existingIds.add(id);
      store.state.questions.push({
        id,
        curriculumId: store.state.curriculum.id,
        semesterId: targetUnit.semesterId,
        unitId: raw.unitId,
        lessonId: raw.lessonId,
        topicId,
        type: raw.type,
        prompt: String(raw.prompt).trim(),
        originalText: String(raw.prompt).trim(),
        options: raw.options,
        correctAnswer: raw.correctAnswer,
        acceptedAnswers: raw.acceptedAnswers,
        hint: raw.hint || 'راجع شرح الموضوع.',
        explanation: raw.explanation || '',
        conceptNote: raw.conceptNote || '',
        reinforcementNote: raw.reinforcementNote || '',
        difficulty: raw.difficulty || 'intermediate',
        skill: raw.skill || 'recall',
        sourceClassification: raw.sourceClassification || 'moe_assessment_book',
        sourceDocumentId: raw.sourceDocumentId || (targetUnit.semesterId === 'sem2' ? 'src-moe-assessment-book-part2' : 'src-moe-assessment-book'),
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
      events: store.state.learningEvents.slice(0, 100),
    });
  });

  return router;
}
