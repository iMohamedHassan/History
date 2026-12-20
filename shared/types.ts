export type QuestionType =
  | 'mcq'
  | 'true_false'
  | 'fill_blank'
  | 'short_answer'
  | 'essay'
  | 'chronology'
  | 'matching'
  | 'cause_effect'
  | 'comparison'
  | 'source_analysis'
  | 'timeline_reading';

export type Difficulty = 'foundational' | 'intermediate' | 'advanced';

export type CognitiveSkill =
  | 'recall'
  | 'understanding'
  | 'cause'
  | 'consequence'
  | 'chronology'
  | 'comparison'
  | 'inference'
  | 'evidence'
  | 'source_interpretation'
  | 'counterfactual'
  | 'essay_construction';

export type SourceClassification =
  | 'user_supplementary_original'
  | 'moe_student_book'
  | 'moe_assessment_book'
  | 'derived_supplementary'
  | 'ai_generated';

export type AnswerProvenance =
  | 'user_pdf_answer_key_p18'
  | 'derived_from_user_pdf_text'
  | 'moe_printed_key'
  | 'generated_suggestion_rubric'
  | 'human_verified';

export type VerificationStatus = 'verified' | 'needs_review' | 'conflict_flagged' | 'rejected';
export type PublicationStatus = 'published' | 'review_queue' | 'draft' | 'archived';

export interface QuestionOption {
  id: string; // 'أ' | 'ب' | 'ج' | 'د' or option key
  text: string;
  misconception?: string; // Explanation if student picks this wrong option
}

export interface MatchingPair {
  id: string;
  prompt: string;
  match: string;
}

export interface RubricCriterion {
  id: string;
  label: string;
  description: string;
  points: number;
  keywords: string[];
}

export interface Question {
  id: string;
  curriculumId: string;
  unitId: string;
  lessonId: string;
  topicId: string;
  orderInLesson?: number;
  type: QuestionType;
  prompt: string;
  originalText: string; // Immutable original wording when imported
  sourceContext?: string; // Short document/table/timeline excerpt for analytical questions
  options?: QuestionOption[];
  // For chronology: array of item texts to order (presented shuffled on client)
  chronologyItems?: string[];
  // For matching / cause_effect
  matchingPairs?: MatchingPair[];
  // Answer key — NEVER exposed to client before submit or during active exam
  correctAnswer: string | boolean | string[] | Record<string, string>;
  acceptedAnswers?: string[]; // Alternative Arabic spellings for fill_blank/short_answer
  hint: string;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
  misconceptionSummary?: string;
  modelAnswerOutline?: string;
  rubric?: RubricCriterion[];
  difficulty: Difficulty;
  skill: CognitiveSkill;
  sourceClassification: SourceClassification;
  sourceDocumentId: string;
  sourcePageRef: string; // e.g. "PDF ص 3"
  pdfPageIndex?: number;
  answerProvenance: AnswerProvenance;
  verificationStatus: VerificationStatus;
  publicationStatus: PublicationStatus;
  isOriginalUserPdf?: boolean;
  needsReviewReason?: string;
  createdAt: string;
  updatedAt: string;
}

// Client-safe question payload (strips answers/explanations/rubric keywords prior to submission)
export interface PublicQuestion {
  id: string;
  curriculumId: string;
  unitId: string;
  lessonId: string;
  topicId: string;
  orderInLesson?: number;
  type: QuestionType;
  prompt: string;
  sourceContext?: string;
  options?: Array<{ id: string; text: string }>;
  chronologyItems?: string[];
  matchingLeft?: Array<{ id: string; prompt: string }>;
  matchingRight?: string[];
  difficulty: Difficulty;
  skill: CognitiveSkill;
  sourceClassification: SourceClassification;
  sourceDocumentId: string;
  sourcePageRef: string;
  answerProvenance: AnswerProvenance;
  verificationStatus: VerificationStatus;
  publicationStatus: PublicationStatus;
  isOriginalUserPdf?: boolean;
  // User-specific status for list previews (never leaks correctAnswer)
  userStatus?: {
    answered: boolean;
    lastCorrect: boolean | null;
    attemptCount: number;
    bookmarked: boolean;
    needsRevision: boolean;
  };
}

export interface Topic {
  id: string;
  lessonId: string;
  title: string;
  learningOutcome: string;
  keyFacts: string[];
  keyDates?: Array<{ date: string; event: string }>;
  sourceDocumentId: string;
  sourcePageRef: string;
  coverageStatus: 'sufficient' | 'partial' | 'zero' | 'awaiting_official_book';
}

export interface LessonComparisonTable {
  title: string;
  headers: string[];
  rows: string[][];
  sourcePageRef: string;
}

export interface Lesson {
  id: string;
  unitId: string;
  order: number;
  title: string;
  summary: string;
  objectives: string[];
  topics: Topic[];
  comparisonTables?: LessonComparisonTable[];
  sourcePages: string;
  officialVerificationStatus: 'supplementary_mapped_awaiting_moe_book' | 'moe_verified';
  published: boolean;
}

export interface Unit {
  id: string;
  curriculumId: string;
  order: number;
  title: string;
  description: string;
  lessons: Lesson[];
  published: boolean;
}

export interface Curriculum {
  id: string;
  country: string;
  system: string;
  academicYear: string;
  grade: string;
  semester: string;
  subject: string;
  title: string;
  units: Unit[];
}

export type SourceDocStatus = 'processed' | 'partially_processed' | 'awaiting_upload' | 'failed';

export interface SourcePageManifest {
  pageNumber: number;
  status: 'processed' | 'unreadable' | 'awaiting_upload';
  contentSummary: string;
  linkedLessonIds: string[];
  extractedQuestionCount: number;
  notes?: string;
}

export interface SourceDocument {
  id: string;
  filename: string;
  title: string;
  documentType: 'official_student_book' | 'official_assessment_book' | 'user_supplementary' | 'handoff_guide';
  academicYear: string;
  totalPages: number;
  processedPages: number;
  unreadablePages: number[];
  sourcePriority: number; // 1 = highest authority
  status: SourceDocStatus;
  officialUrl?: string;
  notes: string;
  pages?: SourcePageManifest[];
  uploadedAt?: string;
}

export interface SourceConflict {
  id: string;
  title: string;
  description: string;
  sourceAId: string;
  sourceAPage: string;
  sourceBId?: string;
  sourceBPage?: string;
  lessonId?: string;
  severity: 'info' | 'warning' | 'critical';
  status: 'open' | 'resolved' | 'deferred_until_moe_upload';
  resolutionNote?: string;
  createdAt: string;
}

export interface QuestionAttempt {
  id: string;
  userId: string;
  questionId: string;
  lessonId: string;
  unitId: string;
  topicId: string;
  context: 'practice' | 'exam' | 'mistakes_retry' | 'revision';
  examAttemptId?: string;
  studentAnswer: string | boolean | string[] | Record<string, string>;
  isCorrect: boolean | null; // null for essays (formative rubric review only)
  hintUsed: boolean;
  explanationViewed: boolean;
  timeSpentSeconds: number;
  attemptNumber: number;
  formativeFeedback?: EssayEvaluationResult;
  createdAt: string;
}

export interface EssayCriterionResult {
  criterionId: string;
  label: string;
  maxPoints: number;
  earnedPoints: number;
  matchedKeywords: string[];
  missingHint: string;
  met: boolean;
}

export interface EssayEvaluationResult {
  source: 'rubric_heuristic' | 'gemini_source_bounded';
  isOfficialGrade: false;
  formativeScore: number;
  maxScore: number;
  confidence: 'high' | 'medium' | 'low';
  needsHumanReview: boolean;
  criteria: EssayCriterionResult[];
  strengths: string[];
  gaps: string[];
  structureFeedback: string;
  disclaimer: string;
}

export interface PracticeFeedbackResponse {
  attempt: QuestionAttempt;
  isCorrect: boolean | null;
  correctAnswer: string | boolean | string[] | Record<string, string>;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
  misconceptionNote?: string;
  modelAnswerOutline?: string;
  rubric?: RubricCriterion[];
  formativeEvaluation?: EssayEvaluationResult;
  sourcePageRef: string;
  sourceDocumentTitle: string;
  answerProvenance: AnswerProvenance;
  needsReview: boolean;
  updatedMastery: TopicMasteryRecord;
  similarQuestionId?: string;
}

export interface TopicMasteryRecord {
  topicId: string;
  lessonId: string;
  unitId: string;
  attemptsCount: number;
  independentCorrectCount: number;
  distinctCorrectQuestionIds: string[];
  hasAnalyticalCorrect: boolean;
  accuracyPercent: number;
  masteryLevel: 'not_started' | 'learning' | 'practicing' | 'mastered' | 'needs_revision';
  streak: number;
  intervalDays: number;
  nextReviewAt: string | null;
  lastAttemptAt: string | null;
}

export interface PracticeSession {
  id: string;
  userId: string;
  lessonId?: string;
  unitId?: string;
  mode: 'lesson' | 'mistakes' | 'revision' | 'bookmarks' | 'topic';
  questionIds: string[];
  currentIndex: number;
  answeredIds: string[];
  startedAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface ExamConfig {
  title?: string;
  examType: 'lesson' | 'unit' | 'semester' | 'custom' | 'revision' | 'analytical';
  unitIds?: string[];
  lessonIds?: string[];
  topicIds?: string[];
  types?: QuestionType[];
  difficulties?: Difficulty[];
  questionCount: number;
  durationMinutes: number;
  includeEssays?: boolean;
}

export interface ExamTemplate {
  id: string;
  title: string;
  description: string;
  config: ExamConfig;
  createdBy: string;
  createdAt: string;
}

export interface ExamAttempt {
  id: string;
  userId: string;
  title: string;
  examType: ExamConfig['examType'];
  config: ExamConfig;
  questionIds: string[]; // Fixed order for this attempt
  answers: Record<string, string | boolean | string[] | Record<string, string>>;
  flaggedIds: string[];
  status: 'in_progress' | 'submitted' | 'expired';
  startedAt: string;
  expiresAt: string;
  submittedAt?: string;
  idempotencyKey?: string;
  result?: ExamResultSummary;
}

export interface ExamResultQuestionReview {
  questionId: string;
  unitId: string;
  lessonId: string;
  type: QuestionType;
  prompt: string;
  sourcePageRef: string;
  studentAnswer: string | boolean | string[] | Record<string, string> | null;
  correctAnswer: string | boolean | string[] | Record<string, string>;
  isCorrect: boolean | null;
  isUnanswered: boolean;
  explanation: string;
  modelAnswerOutline?: string;
  formativeEvaluation?: EssayEvaluationResult;
}

export interface ExamResultSummary {
  objectiveTotal: number;
  objectiveCorrect: number;
  objectiveIncorrect: number;
  objectiveUnanswered: number;
  essayTotal: number;
  essayAnswered: number;
  objectiveScorePercent: number;
  byUnit: Array<{ unitId: string; unitTitle: string; total: number; correct: number; percent: number }>;
  byType: Array<{ type: QuestionType; total: number; correct: number; percent: number }>;
  weakLessonIds: string[];
  reviews: ExamResultQuestionReview[];
}

export interface MistakeItem {
  question: PublicQuestion;
  lastWrongAt: string;
  wrongCount: number;
  subsequentCorrectCount: number;
  cleared: boolean;
  lessonTitle: string;
  unitTitle: string;
  topicTitle: string;
  explanation: string;
  sourcePageRef: string;
  lastStudentAnswer: unknown;
}

export interface UserProfile {
  id: string;
  displayName: string;
  role: 'student' | 'admin';
  isDemo: boolean;
  grade: string;
  semester: string;
  createdAt: string;
}

export interface LearningEvent {
  id: string;
  userId: string;
  eventType:
    | 'question_answered'
    | 'lesson_practice_completed'
    | 'lesson_mastered'
    | 'unit_exam_completed'
    | 'semester_exam_completed'
    | 'revision_session_completed';
  payload: Record<string, unknown>;
  forwardedToMada: boolean;
  createdAt: string;
}

export interface AdminAuditLog {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  before?: unknown;
  after?: unknown;
  createdAt: string;
}

export interface DashboardSummary {
  user: UserProfile;
  curriculumTitle: string;
  totalQuestions: number;
  totalOriginalQuestions: number;
  totalAdditionalQuestions: number;
  totalAssessmentQuestions: number;
  answeredUniqueCount: number;
  totalAttemptsCount: number;
  overallAccuracyPercent: number;
  masteredLessonsCount: number;
  totalLessonsCount: number;
  mistakesOpenCount: number;
  bookmarksCount: number;
  dueRevisionCount: number;
  units: Array<{
    id: string;
    order: number;
    title: string;
    totalLessons: number;
    completedLessons: number;
    totalQuestions: number;
    answeredQuestions: number;
    accuracyPercent: number;
  }>;
  lessonsInProgress: Array<{
    lessonId: string;
    unitId: string;
    title: string;
    answered: number;
    total: number;
    accuracyPercent: number;
    masteryState: string;
  }>;
  weakTopics: Array<{
    topicId: string;
    topicTitle: string;
    lessonId: string;
    lessonTitle: string;
    accuracyPercent: number;
    attemptsCount: number;
  }>;
  recommendedNext: {
    actionType: 'continue_lesson' | 'review_mistakes' | 'spaced_revision' | 'start_lesson' | 'take_exam';
    title: string;
    description: string;
    targetId?: string;
  };
  recentSessions: Array<{
    id: string;
    label: string;
    date: string;
    answeredCount: number;
    totalCount: number;
    kind: 'practice' | 'exam';
  }>;
  aiAvailable: boolean;
  madaIntegrationMode: 'standalone_local' | 'connected';
}
