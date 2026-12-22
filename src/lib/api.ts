import type {
  AdminAuditLog,
  Curriculum,
  DashboardSummary,
  ExamAttempt,
  ExamConfig,
  ExamTemplate,
  LearningActivityEvent,
  Lesson,
  MistakeItem,
  PracticeFeedbackResponse,
  PracticeSession,
  PublicQuestion,
  Question,
  Semester,
  SemesterId,
  SemesterProgressSummary,
  SourceConflict,
  SourceDocument,
  SolvedQuestion,
  Topic,
  TopicLearningState,
  TopicMasteryRecord,
  TopicStudyStateRecord,
  UserProfile,
  EssayProgressStats,
} from '../../shared/types';

const API_BASE = '/api/v1';

// Security: store Bearer tokens strictly in JS memory (never localStorage/sessionStorage).
let studentToken: string | null = null;
let adminToken: string | null = null;

export function setStudentToken(token: string | null) {
  studentToken = token;
}

export function getStudentToken(): string | null {
  return studentToken;
}

export function setAdminToken(token: string | null) {
  adminToken = token;
}

export function getAdminToken(): string | null {
  return adminToken;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  scope: 'student' | 'admin' | 'public' = 'student'
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  const token = scope === 'admin' ? adminToken : scope === 'student' ? studentToken : null;
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  const isJson = res.headers.get('content-type')?.includes('application/json');
  const payload = isJson ? await res.json() : await res.text();
  if (!res.ok) {
    const msg =
      typeof payload === 'object' && payload && 'error' in payload
        ? String((payload as { error: unknown }).error)
        : `تعذر إتمام الطلب (${res.status})`;
    throw new ApiError(msg, res.status);
  }
  return payload as T;
}

export interface AuthConfigResponse {
  demoEnabled: boolean;
  adminClaimed: boolean;
  adminEnvConfigured: boolean;
  adminBootstrapAllowed: boolean;
  storageMode: 'postgres' | 'dev_json' | 'ephemeral_warning';
}

export interface LessonDetailResponse {
  semester: { id: SemesterId; title: string };
  unit: { id: string; order: number; title: string; semesterId: SemesterId };
  lesson: Omit<Lesson, 'topics'> & {
    topics: Array<Topic & { questionCount: number; mastery: TopicMasteryRecord }>;
  };
  prevLesson: { id: string; title: string } | null;
  nextLesson: { id: string; title: string } | null;
  lessonExams: Array<{
    id: string;
    submittedAt: string;
    objectiveScorePercent: number;
    questionCount: number;
  }>;
  stats: {
    totalQuestions: number;
    originalQuestions: number;
    officialTextbookQuestions?: number;
    additionalQuestions: number;
    answeredUnique: number;
    contentCompletedTopics: number;
    masteredTopics: number;
    totalTopics: number;
    accuracyPercent: number;
    countsByType: Record<string, number>;
  };
  questionsPreview: PublicQuestion[];
}

export interface TopicDetailResponse {
  semester: { id: SemesterId; title: string };
  unit: { id: string; order: number; title: string; semesterId: SemesterId };
  lesson: { id: string; order: number; title: string; sourcePages: string; semesterId: SemesterId };
  topic: Topic;
  topicIndex: number;
  totalTopicsInLesson: number;
  prevTopic: { id: string; title: string; lessonId: string; lessonTitle: string } | null;
  nextTopic: { id: string; title: string; lessonId: string; lessonTitle: string } | null;
  questionCount: number;
  objectiveCount: number;
  essayCount: number;
  mastery: TopicMasteryRecord;
}

export interface EnrichedCurriculumTopic {
  id: string;
  semesterId: SemesterId;
  lessonId: string;
  order: number;
  title: string;
  estimatedMinutes: number;
  learningOutcome: string;
  sourcePageRef: string;
  learningState: TopicLearningState;
  contentCompleted: boolean;
  questionCount: number;
}

export type EnrichedCurriculumLesson = Omit<Lesson, 'topics'> & {
  topics: EnrichedCurriculumTopic[];
  estimatedMinutes: number;
  questionCount: number;
  originalQuestionCount: number;
  officialTextbookQuestionCount?: number;
  answeredCount: number;
  accuracyPercent: number;
  studiedTopicsCount: number;
  contentCompletedTopicsCount: number;
  masteredTopicsCount: number;
  totalTopicsCount: number;
  completionState: 'mastered' | 'in_progress' | 'not_started';
};

export type EnrichedCurriculumUnit = Omit<Curriculum['units'][number], 'lessons'> & {
  lessons: EnrichedCurriculumLesson[];
};

export type EnrichedCurriculumSemester = Omit<Semester, 'units'> & {
  units: EnrichedCurriculumUnit[];
  stats: {
    totalUnits: number;
    totalLessons: number;
    completedLessons: number;
    totalTopics: number;
    studiedTopics: number;
    contentCompletedTopics: number;
    masteredTopics: number;
    totalQuestions: number;
    answeredQuestions: number;
    completionPercent: number;
  };
};

export interface EnrichedCurriculum extends Omit<Curriculum, 'units' | 'semesters'> {
  semesters: EnrichedCurriculumSemester[];
  units: EnrichedCurriculumUnit[];
}

export interface ProgressResponse {
  semesterId: SemesterId | 'all';
  totalAttempts: number;
  objectiveAttempts: number;
  hintedAttempts: number;
  overallAccuracyPercent: number;
  totalTopics: number;
  studiedTopics: number;
  contentCompletedTopics: number;
  masteredTopics: number;
  bySemester: SemesterProgressSummary[];
  byUnit: Array<{
    unitId: string;
    semesterId?: SemesterId;
    semesterTitle?: string;
    title: string;
    attempts: number;
    correct: number;
    independentCorrect: number;
    accuracyPercent: number;
  }>;
  byLesson: Array<{
    lessonId: string;
    semesterId?: SemesterId;
    unitId: string;
    unitOrder: number;
    title: string;
    attempts: number;
    correct: number;
    accuracyPercent: number;
    topicsTotal: number;
    topicsStudied: number;
    topicsContentCompleted: number;
    topicsMastered: number;
  }>;
  byType: Array<{
    type: string;
    attempts: number;
    correct: number;
    accuracyPercent: number;
  }>;
  strongTopics: Array<{
    semesterId?: SemesterId;
    semesterTitle?: string;
    topicId: string;
    topicTitle: string;
    lessonId: string;
    lessonTitle: string;
    mastery: TopicMasteryRecord;
  }>;
  weakTopics: Array<{
    semesterId?: SemesterId;
    semesterTitle?: string;
    topicId: string;
    topicTitle: string;
    lessonId: string;
    lessonTitle: string;
    mastery: TopicMasteryRecord;
  }>;
  essayStats?: EssayProgressStats;
  recentEvents: LearningActivityEvent[];
}

export interface AdminOverviewResponse {
  importReport: {
    totalSources: number;
    processedSources: number;
    partiallyProcessedSources?: number;
    awaitingUploadSources: number;
    totalUnits: number;
    totalLessons: number;
    totalTopics: number;
    unpublishedTopicsCount: number;
    totalOriginalQuestions: number;
    targetOriginalQuestions: number;
    totalOfficialTextbookQuestions: number;
    totalAdditionalQuestions: number;
    totalAssessmentQuestions: number;
    totalPublished: number;
    reviewQueueCount: number;
    verifiedAnswersCount: number;
    needsReviewCount: number;
    conflictFlaggedCount: number;
    openConflictsCount: number;
    duplicateWarnings: Array<{ q1: string; q2: string; similarity: number; promptPreview: string }>;
    bySemester?: Array<{
      id: SemesterId;
      title: string;
      totalUnits: number;
      totalLessons: number;
      totalTopics: number;
      totalQuestions: number;
      originalQuestions: number;
      officialTextbookQuestions: number;
      additionalQuestions: number;
      assessmentQuestions: number;
    }>;
    byLesson: Array<{
      semesterId?: SemesterId;
      unitId: string;
      unitOrder: number;
      lessonId: string;
      lessonTitle: string;
      topicsCount: number;
      published: boolean;
      originalCount: number;
      officialTextbookCount?: number;
      additionalCount: number;
      assessmentCount: number;
      totalCount: number;
      needsReviewCount: number;
      mcqCount: number;
      tfCount: number;
      fillCount: number;
      essayCount: number;
    }>;
  };
  analytics: {
    activeLearners: number;
    registeredStudents: number;
    totalAttempts: number;
    overallAccuracyPercent: number;
    submittedExamsCount: number;
  };
  storageMode: 'postgres' | 'dev_json' | 'ephemeral_warning';
  sources: SourceDocument[];
  conflicts: SourceConflict[];
  aiAvailable: boolean;
}

export const api = {
  // Auth & Config
  authConfig: () => request<AuthConfigResponse>('/auth/config', {}, 'public'),

  registerStudent: async (body: { displayName: string; email: string; password: string }) => {
    const data = await request<{ token: string; user: UserProfile }>(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(body) },
      'public'
    );
    setStudentToken(data.token);
    return data.user;
  },

  loginStudent: async (body: { email: string; password: string }) => {
    const data = await request<{ token: string; user: UserProfile }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify(body) },
      'public'
    );
    setStudentToken(data.token);
    return data.user;
  },

  initDemoStudent: async () => {
    const data = await request<{ token: string; user: UserProfile }>(
      '/auth/demo-student',
      { method: 'POST' },
      'public'
    );
    setStudentToken(data.token);
    return data.user;
  },

  logoutStudent: async () => {
    if (studentToken) {
      await request('/auth/logout', { method: 'POST' }, 'student').catch(() => undefined);
    }
    setStudentToken(null);
  },

  adminStatus: () =>
    request<{
      claimed: boolean;
      envConfigured: boolean;
      bootstrapAllowed: boolean;
      storageMode: 'postgres' | 'dev_json' | 'ephemeral_warning';
    }>('/auth/admin-status', {}, 'public'),

  adminClaim: async (passcode: string) => {
    const data = await request<{ token: string; user: UserProfile }>(
      '/auth/admin/claim',
      { method: 'POST', body: JSON.stringify({ passcode }) },
      'public'
    );
    setAdminToken(data.token);
    return data.user;
  },

  adminLogin: async (passcode: string) => {
    const data = await request<{ token: string; user: UserProfile }>(
      '/auth/admin/login',
      { method: 'POST', body: JSON.stringify({ passcode }) },
      'public'
    );
    setAdminToken(data.token);
    return data.user;
  },

  adminLogout: async () => {
    if (adminToken) {
      await request('/auth/logout', { method: 'POST' }, 'admin').catch(() => undefined);
    }
    setAdminToken(null);
  },

  // Student Experience
  getDashboard: () => request<DashboardSummary>('/dashboard'),
  getCurriculum: (semesterId?: SemesterId) =>
    request<{ curriculum: EnrichedCurriculum }>(
      semesterId ? `/curriculum?semesterId=${encodeURIComponent(semesterId)}` : '/curriculum'
    ),
  getLesson: (lessonId: string) => request<LessonDetailResponse>(`/lessons/${encodeURIComponent(lessonId)}`),

  getTopic: (topicId: string) => request<TopicDetailResponse>(`/topics/${encodeURIComponent(topicId)}`),
  startTopic: (topicId: string) =>
    request<{ studyState: TopicStudyStateRecord; mastery: TopicMasteryRecord }>(
      `/topics/${encodeURIComponent(topicId)}/start`,
      { method: 'POST' }
    ),
  completeTopicContent: (topicId: string) =>
    request<{ studyState: TopicStudyStateRecord; mastery: TopicMasteryRecord }>(
      `/topics/${encodeURIComponent(topicId)}/complete-content`,
      { method: 'POST' }
    ),

  getQuestions: (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ total: number; questions: PublicQuestion[] }>(`/questions${suffix}`);
  },

  getSolvedQuestions: (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{
      total: number;
      countsByLesson: Record<string, number>;
      questions: SolvedQuestion[];
    }>(`/solved-questions${suffix}`);
  },

  getQuestion: (id: string) => request<{ question: PublicQuestion }>(`/questions/${encodeURIComponent(id)}`),
  getHint: (id: string) => request<{ hint: string; questionId: string }>(`/questions/${encodeURIComponent(id)}/hint`),

  createPracticeSession: (body: {
    semesterId?: SemesterId;
    lessonId?: string;
    unitId?: string;
    topicId?: string;
    mode?: 'lesson' | 'mistakes' | 'revision' | 'bookmarks' | 'topic';
    onlyUnanswered?: boolean;
  }) =>
    request<{ session: PracticeSession; questions: PublicQuestion[] }>('/practice/sessions', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getPracticeSession: (sessionId: string) =>
    request<{ session: PracticeSession; questions: PublicQuestion[] }>(
      `/practice/sessions/${encodeURIComponent(sessionId)}`
    ),

  submitPracticeAnswer: (body: {
    questionId: string;
    studentAnswer: string | boolean | string[] | Record<string, string>;
    hintUsed: boolean;
    timeSpentSeconds: number;
    sessionId?: string;
    context?: 'practice' | 'mistakes_retry' | 'revision' | 'topic_practice';
    useAiFeedback?: boolean;
  }) =>
    request<PracticeFeedbackResponse>('/practice/submit', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  askAiExplain: (questionId: string, studentAnswer: string) =>
    request<{ explanation: string; sourceCitation: string }>('/ai/explain', {
      method: 'POST',
      body: JSON.stringify({ questionId, studentAnswer }),
    }),

  getMistakes: (semesterId?: SemesterId) =>
    request<{ openCount: number; clearedCount: number; items: MistakeItem[] }>(
      semesterId ? `/mistakes?semesterId=${encodeURIComponent(semesterId)}` : '/mistakes'
    ),

  getBookmarks: (semesterId?: SemesterId) =>
    request<{ items: Array<{ createdAt: string; question: PublicQuestion }> }>(
      semesterId ? `/bookmarks?semesterId=${encodeURIComponent(semesterId)}` : '/bookmarks'
    ),

  toggleBookmark: (questionId: string) =>
    request<{ questionId: string; bookmarked: boolean }>('/bookmarks/toggle', {
      method: 'POST',
      body: JSON.stringify({ questionId }),
    }),

  // Exams
  getExamTemplates: (semesterId?: SemesterId | 'all') =>
    request<{ templates: ExamTemplate[] }>(
      semesterId ? `/exams/templates?semesterId=${encodeURIComponent(semesterId)}` : '/exams/templates'
    ),
  getExamAttempts: () =>
    request<{
      attempts: Array<{
        id: string;
        semesterId?: SemesterId | 'all';
        title: string;
        examType: ExamConfig['examType'];
        questionCount: number;
        answeredCount: number;
        status: ExamAttempt['status'];
        startedAt: string;
        expiresAt: string;
        submittedAt?: string;
        objectiveScorePercent: number | null;
      }>;
    }>('/exams/attempts'),

  startExam: (config: Partial<ExamConfig>) =>
    request<{ attempt: ExamAttempt; questions: PublicQuestion[] }>('/exams/start', {
      method: 'POST',
      body: JSON.stringify(config),
    }),

  getExamAttempt: (id: string) =>
    request<{ attempt: ExamAttempt; questions: PublicQuestion[] }>(`/exams/attempts/${encodeURIComponent(id)}`),

  saveExamAnswer: (
    attemptId: string,
    body: { questionId: string; answer?: string | boolean | string[] | Record<string, string>; flagged?: boolean }
  ) =>
    request<{ ok: boolean; answeredCount: number; flaggedIds: string[] }>(
      `/exams/attempts/${encodeURIComponent(attemptId)}/answer`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      }
    ),

  submitExam: (attemptId: string) =>
    request<{ attempt: ExamAttempt }>(`/exams/attempts/${encodeURIComponent(attemptId)}/submit`, {
      method: 'POST',
    }),

  // Progress & Settings
  getProgress: (semesterId?: SemesterId) =>
    request<ProgressResponse>(
      semesterId ? `/progress?semesterId=${encodeURIComponent(semesterId)}` : '/progress'
    ),
  getSettings: () =>
    request<{
      settings: { theme: 'light' | 'dark'; fontScale: number; highContrast: boolean };
      storageMode: 'postgres' | 'dev_json' | 'ephemeral_warning';
    }>('/settings'),
  saveSettings: (settings: { theme: 'light' | 'dark'; fontScale: number; highContrast: boolean }) =>
    request<{ settings: { theme: 'light' | 'dark'; fontScale: number; highContrast: boolean } }>('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  // Admin
  adminOverview: () => request<AdminOverviewResponse>('/admin/overview', {}, 'admin'),
  adminCurriculum: (semesterId?: SemesterId) =>
    request<{ curriculum: Curriculum }>(
      semesterId ? `/admin/curriculum?semesterId=${encodeURIComponent(semesterId)}` : '/admin/curriculum',
      {},
      'admin'
    ),
  adminUpdateLesson: (lessonId: string, patch: Partial<Lesson>) =>
    request<{ lesson: Lesson }>(
      `/admin/lessons/${encodeURIComponent(lessonId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      'admin'
    ),
  adminCreateTopic: (lessonId: string, body: Partial<Topic>) =>
    request<{ topic: Topic }>(
      `/admin/lessons/${encodeURIComponent(lessonId)}/topics`,
      { method: 'POST', body: JSON.stringify(body) },
      'admin'
    ),
  adminUpdateTopic: (topicId: string, patch: Partial<Topic>) =>
    request<{ topic: Topic }>(
      `/admin/topics/${encodeURIComponent(topicId)}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      'admin'
    ),
  adminReorderTopics: (lessonId: string, topicIds: string[]) =>
    request<{ topics: Topic[] }>(
      `/admin/lessons/${encodeURIComponent(lessonId)}/topics/reorder`,
      { method: 'POST', body: JSON.stringify({ topicIds }) },
      'admin'
    ),
  adminQuestions: (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ total: number; questions: Question[] }>(`/admin/questions${suffix}`, {}, 'admin');
  },
  adminCreateQuestion: (body: Partial<Question>) =>
    request<{ question: Question }>(
      '/admin/questions',
      { method: 'POST', body: JSON.stringify(body) },
      'admin'
    ),
  adminUpdateQuestion: (id: string, patch: Partial<Question>) =>
    request<{ question: Question }>(
      `/admin/questions/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      'admin'
    ),
  adminGenerateAiDraft: (body: { lessonId: string; topicId?: string; skill?: string; difficulty?: string }) =>
    request<{ question: Question }>(
      '/admin/ai/generate-draft',
      { method: 'POST', body: JSON.stringify(body) },
      'admin'
    ),
  adminUpdateConflict: (id: string, patch: { status: SourceConflict['status']; resolutionNote?: string }) =>
    request<{ conflict: SourceConflict }>(
      `/admin/conflicts/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(patch) },
      'admin'
    ),
  adminImportQuestions: (questions: Partial<Question>[]) =>
    request<{ addedCount: number; errors: string[] }>(
      '/admin/import/questions',
      { method: 'POST', body: JSON.stringify({ questions }) },
      'admin'
    ),
  adminAuditLogs: () => request<{ logs: AdminAuditLog[] }>('/admin/audit-logs', {}, 'admin'),
  adminLearningEvents: () =>
    request<{ events: LearningActivityEvent[] }>('/admin/learning-events', {}, 'admin'),
  adminExportFile: async (format: 'json' | 'csv', semesterId?: SemesterId) => {
    const qs = semesterId ? `?semesterId=${encodeURIComponent(semesterId)}` : '';
    const res = await fetch(`${API_BASE}/admin/export/questions.${format}${qs}`, {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
    });
    if (!res.ok) throw new ApiError('تعذر تصدير الملف.', res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `national-history-questions${semesterId ? `-${semesterId}` : ''}.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
