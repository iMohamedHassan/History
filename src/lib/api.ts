import type {
  AdminAuditLog,
  Curriculum,
  DashboardSummary,
  ExamAttempt,
  ExamConfig,
  ExamTemplate,
  LearningEvent,
  Lesson,
  MistakeItem,
  PracticeFeedbackResponse,
  PracticeSession,
  PublicQuestion,
  Question,
  SourceConflict,
  SourceDocument,
  TopicMasteryRecord,
  UserProfile,
} from '../../shared/types';

const API_BASE = '/api/learning/v1';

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

export interface LessonDetailResponse {
  unit: { id: string; order: number; title: string };
  lesson: Omit<Lesson, 'topics'> & {
    topics: Array<Lesson['topics'][number] & { questionCount: number; mastery: TopicMasteryRecord }>;
  };
  stats: {
    totalQuestions: number;
    originalQuestions: number;
    additionalQuestions: number;
    answeredUnique: number;
    accuracyPercent: number;
    countsByType: Record<string, number>;
  };
  questionsPreview: PublicQuestion[];
}

export interface EnrichedCurriculum extends Omit<Curriculum, 'units'> {
  units: Array<
    Omit<Curriculum['units'][number], 'lessons'> & {
      lessons: Array<
        Lesson & {
          questionCount: number;
          originalQuestionCount: number;
          answeredCount: number;
          accuracyPercent: number;
          masteredTopicsCount: number;
          totalTopicsCount: number;
          completionState: 'mastered' | 'in_progress' | 'not_started';
        }
      >;
    }
  >;
}

export interface ProgressResponse {
  totalAttempts: number;
  objectiveAttempts: number;
  hintedAttempts: number;
  overallAccuracyPercent: number;
  byUnit: Array<{
    unitId: string;
    title: string;
    attempts: number;
    correct: number;
    independentCorrect: number;
    accuracyPercent: number;
  }>;
  byLesson: Array<{
    lessonId: string;
    unitId: string;
    unitOrder: number;
    title: string;
    attempts: number;
    correct: number;
    accuracyPercent: number;
  }>;
  byType: Array<{
    type: string;
    attempts: number;
    correct: number;
    accuracyPercent: number;
  }>;
  strongTopics: Array<{
    topicId: string;
    topicTitle: string;
    lessonId: string;
    lessonTitle: string;
    mastery: TopicMasteryRecord;
  }>;
  weakTopics: Array<{
    topicId: string;
    topicTitle: string;
    lessonId: string;
    lessonTitle: string;
    mastery: TopicMasteryRecord;
  }>;
  recentEvents: LearningEvent[];
}

export interface AdminOverviewResponse {
  importReport: {
    totalSources: number;
    processedSources: number;
    awaitingUploadSources: number;
    totalOriginalQuestions: number;
    targetOriginalQuestions: number;
    totalAdditionalQuestions: number;
    totalAssessmentQuestions: number;
    totalPublished: number;
    reviewQueueCount: number;
    verifiedAnswersCount: number;
    needsReviewCount: number;
    conflictFlaggedCount: number;
    openConflictsCount: number;
    duplicateWarnings: Array<{ q1: string; q2: string; similarity: number; promptPreview: string }>;
    byLesson: Array<{
      unitId: string;
      unitOrder: number;
      lessonId: string;
      lessonTitle: string;
      originalCount: number;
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
    totalAttempts: number;
    overallAccuracyPercent: number;
    submittedExamsCount: number;
  };
  sources: SourceDocument[];
  conflicts: SourceConflict[];
  aiAvailable: boolean;
}

export const api = {
  // Auth
  health: () =>
    request<{
      ok: boolean;
      aiAvailable: boolean;
      madaIntegrationMode: 'standalone_local' | 'connected';
      adminClaimed: boolean;
      adminEnvConfigured: boolean;
    }>('/health', {}, 'public'),

  initDemoStudent: async () => {
    const data = await request<{ token: string; user: UserProfile }>(
      '/auth/demo-student',
      { method: 'POST' },
      'public'
    );
    setStudentToken(data.token);
    return data.user;
  },

  adminStatus: () =>
    request<{ claimed: boolean; envConfigured: boolean }>('/auth/admin-status', {}, 'public'),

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
  getCurriculum: () => request<{ curriculum: EnrichedCurriculum }>('/curriculum'),
  getLesson: (lessonId: string) => request<LessonDetailResponse>(`/lessons/${encodeURIComponent(lessonId)}`),

  getQuestions: (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ total: number; questions: PublicQuestion[] }>(`/questions${suffix}`);
  },

  getQuestion: (id: string) => request<{ question: PublicQuestion }>(`/questions/${encodeURIComponent(id)}`),
  getHint: (id: string) => request<{ hint: string; questionId: string }>(`/questions/${encodeURIComponent(id)}/hint`),

  createPracticeSession: (body: {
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
    context?: 'practice' | 'mistakes_retry' | 'revision';
    useAiFeedback?: boolean;
  }) =>
    request<PracticeFeedbackResponse>('/practice/submit', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  askAiExplain: (questionId: string, studentAnswer: string) =>
    request<{ explanation: string; sourceRefs: string[] }>('/ai/explain', {
      method: 'POST',
      body: JSON.stringify({ questionId, studentAnswer }),
    }),

  getMistakes: () =>
    request<{ openCount: number; clearedCount: number; items: MistakeItem[] }>('/mistakes'),

  getBookmarks: () =>
    request<{ items: Array<{ createdAt: string; question: PublicQuestion }> }>('/bookmarks'),

  toggleBookmark: (questionId: string) =>
    request<{ questionId: string; bookmarked: boolean }>('/bookmarks/toggle', {
      method: 'POST',
      body: JSON.stringify({ questionId }),
    }),

  // Exams
  getExamTemplates: () => request<{ templates: ExamTemplate[] }>('/exams/templates'),
  getExamAttempts: () =>
    request<{
      attempts: Array<{
        id: string;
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
  getProgress: () => request<ProgressResponse>('/progress'),
  getSettings: () =>
    request<{
      settings: { theme: 'light' | 'dark'; fontScale: number; highContrast: boolean };
      madaIntegrationMode: 'standalone_local' | 'connected';
    }>('/settings'),
  saveSettings: (settings: { theme: 'light' | 'dark'; fontScale: number; highContrast: boolean }) =>
    request<{ settings: { theme: 'light' | 'dark'; fontScale: number; highContrast: boolean } }>('/settings', {
      method: 'PUT',
      body: JSON.stringify(settings),
    }),

  // Admin
  adminOverview: () => request<AdminOverviewResponse>('/admin/overview', {}, 'admin'),
  adminQuestions: (params: Record<string, string | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ total: number; questions: Question[] }>(`/admin/questions${suffix}`, {}, 'admin');
  },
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
    request<{ mode: string; events: LearningEvent[] }>('/admin/learning-events', {}, 'admin'),
  adminExportFile: async (format: 'json' | 'csv') => {
    const res = await fetch(`${API_BASE}/admin/export/questions.${format}`, {
      headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : {},
    });
    if (!res.ok) throw new ApiError('تعذر تصدير الملف.', res.status);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mada-history-questions.${format}`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
