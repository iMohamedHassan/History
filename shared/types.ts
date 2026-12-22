export type SemesterId = 'sem1' | 'sem2';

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
  | 'derived_from_moe_student_book'
  | 'generated_suggestion_rubric'
  | 'human_verified';

export type VerificationStatus = 'verified' | 'needs_review' | 'conflict_flagged' | 'rejected';
export type PublicationStatus = 'published' | 'review_queue' | 'draft' | 'archived';

export interface QuestionOption {
  id: string;
  text: string;
  misconception?: string;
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
  semesterId: SemesterId;
  unitId: string;
  lessonId: string;
  topicId: string;
  orderInLesson?: number;
  type: QuestionType;
  prompt: string;
  originalText: string;
  sourceContext?: string;
  options?: QuestionOption[];
  chronologyItems?: string[];
  matchingPairs?: MatchingPair[];
  correctAnswer: string | boolean | string[] | Record<string, string>;
  acceptedAnswers?: string[];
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
  sourcePageRef: string;
  pdfPageIndex?: number;
  answerProvenance: AnswerProvenance;
  verificationStatus: VerificationStatus;
  publicationStatus: PublicationStatus;
  isOriginalUserPdf?: boolean;
  isOfficialTextbookQuestion?: boolean;
  needsReviewReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PublicQuestion {
  id: string;
  curriculumId: string;
  semesterId: SemesterId;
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
  isOfficialTextbookQuestion?: boolean;
  userStatus?: {
    answered: boolean;
    lastCorrect: boolean | null;
    attemptCount: number;
    bookmarked: boolean;
    needsRevision: boolean;
  };
}

export interface SolvedQuestion {
  id: string;
  semesterId: SemesterId;
  semesterTitle: string;
  unitId: string;
  unitOrder: number;
  unitTitle: string;
  lessonId: string;
  lessonOrder: number;
  lessonTitle: string;
  topicId: string;
  topicOrder: number;
  topicTitle: string;
  orderInLesson?: number;
  type: QuestionType;
  prompt: string;
  sourceContext?: string;
  options?: Array<{ id: string; text: string; isCorrect: boolean; misconception?: string }>;
  optionExplanations?: OptionExplanationItem[];
  chronologyItems?: string[];
  matchingPairs?: MatchingPair[];
  correctAnswer: string | boolean | string[] | Record<string, string>;
  acceptedAnswers?: string[];
  explanation: string;
  conceptNote?: string;
  reinforcementNote?: string;
  misconceptionSummary?: string;
  modelAnswerOutline?: string;
  rubric?: RubricCriterion[];
  difficulty: Difficulty;
  skill: CognitiveSkill;
  sourceClassification: SourceClassification;
  sourceDocumentId: string;
  sourcePageRef: string;
  answerProvenance: AnswerProvenance;
  isOriginalUserPdf?: boolean;
  isOfficialTextbookQuestion?: boolean;
  bookmarked?: boolean;
}

// =========================================================
// Structured Digital Textbook Content Models
// =========================================================

export interface TopicContentSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface TopicDefinition {
  term: string;
  definition: string;
}

export interface TopicDateEvent {
  date: string;
  event: string;
}

export interface TopicFigure {
  name: string;
  role: string;
}

export interface TopicPlace {
  name: string;
  significance: string;
}

export interface TopicCauseEffect {
  cause: string;
  effect: string;
}

export interface LessonComparisonTable {
  title: string;
  headers: string[];
  rows: string[][];
  sourcePageRef: string;
}

export interface Topic {
  id: string;
  semesterId: SemesterId;
  lessonId: string;
  order?: number;
  title: string;
  estimatedMinutes?: number;
  intro?: string;
  learningOutcome: string;
  sections?: TopicContentSection[];
  definitions?: TopicDefinition[];
  keyFacts: string[];
  keyDates?: TopicDateEvent[];
  keyFigures?: TopicFigure[];
  keyPlaces?: TopicPlace[];
  causeEffect?: TopicCauseEffect[];
  comparisonTables?: LessonComparisonTable[];
  rememberPoints?: string[];
  sourceDocumentId: string;
  sourcePageRef: string;
  coverageStatus: 'sufficient' | 'partial' | 'zero' | 'awaiting_official_book';
  published?: boolean;
}

export interface Lesson {
  id: string;
  semesterId: SemesterId;
  unitId: string;
  order: number;
  title: string;
  summary: string;
  estimatedMinutes?: number;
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
  semesterId: SemesterId;
  order: number;
  title: string;
  description: string;
  lessons: Lesson[];
  published: boolean;
}

export interface Semester {
  id: SemesterId;
  order: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  officialPartLabel: string;
  sourceDocumentId: string;
  totalSourcePages: number;
  published: boolean;
  units: Unit[];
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
  semesters: Semester[];
  units: Unit[];
}

export type SourceDocStatus = 'processed' | 'partially_processed' | 'awaiting_upload' | 'failed';

export interface SourcePageManifest {
  pageNumber: number;
  status: 'processed' | 'unreadable' | 'awaiting_upload' | 'intentionally_excluded';
  contentSummary: string;
  linkedLessonIds: string[];
  extractedQuestionCount: number;
  notes?: string;
}

export interface SourceDocument {
  id: string;
  semesterId: SemesterId | 'all';
  filename: string;
  title: string;
  documentType: 'official_student_book' | 'official_assessment_book' | 'user_supplementary' | 'handoff_guide';
  academicYear: string;
  totalPages: number;
  processedPages: number;
  unreadablePages: number[];
  excludedPages?: number[];
  sourcePriority: number;
  status: SourceDocStatus;
  officialUrl?: string;
  notes: string;
  pages?: SourcePageManifest[];
  uploadedAt?: string;
}

export interface SourceConflict {
  id: string;
  semesterId?: SemesterId | 'all';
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
  semesterId?: SemesterId;
  questionId: string;
  lessonId: string;
  unitId: string;
  topicId: string;
  context: 'practice' | 'exam' | 'mistakes_retry' | 'revision' | 'topic_practice';
  examAttemptId?: string;
  studentAnswer: string | boolean | string[] | Record<string, string>;
  isCorrect: boolean | null;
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

export type EssayGradingStatus = 'correct' | 'partial' | 'incorrect' | 'insufficient';

export interface EssayEvaluationResult {
  source: 'rubric_heuristic' | 'gemini_source_bounded';
  isOfficialGrade: false;
  formativeScore: number;
  maxScore: number;
  status?: EssayGradingStatus;
  score?: number;
  correctPoints?: string[];
  missingPoints?: string[];
  mistakes?: string[];
  explanation?: string;
  modelAnswer?: string;
  aiError?: string;
  confidence: 'high' | 'medium' | 'low';
  needsHumanReview: boolean;
  criteria: EssayCriterionResult[];
  strengths: string[];
  gaps: string[];
  structureFeedback: string;
  disclaimer: string;
}

export interface EssayProgressStats {
  gradedCount: number;
  avgScorePercent: number;
  byStatus: {
    correct: number;
    partial: number;
    incorrect: number;
    insufficient: number;
  };
}

export interface OptionExplanationItem {
  id: string;
  text: string;
  isCorrect: boolean;
  explanation: string;
}

export type TopicLearningState =
  | 'not_started'
  | 'studying'
  | 'content_completed'
  | 'practice_completed'
  | 'needs_revision'
  | 'mastered';

export interface TopicStudyStateRecord {
  userId: string;
  semesterId?: SemesterId;
  topicId: string;
  lessonId: string;
  unitId: string;
  startedAt: string;
  lastStudiedAt: string;
  contentCompletedAt?: string | null;
}

export interface TopicMasteryRecord {
  semesterId?: SemesterId;
  topicId: string;
  lessonId: string;
  unitId: string;
  learningState: TopicLearningState;
  contentCompleted: boolean;
  contentCompletedAt: string | null;
  lastStudiedAt: string | null;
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

export interface PracticeFeedbackResponse {
  attempt: QuestionAttempt;
  isCorrect: boolean | null;
  correctAnswer: string | boolean | string[] | Record<string, string>;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
  misconceptionNote?: string;
  optionExplanations?: OptionExplanationItem[];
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

export interface PracticeSession {
  id: string;
  userId: string;
  semesterId?: SemesterId;
  lessonId?: string;
  unitId?: string;
  topicId?: string;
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
  examType: 'lesson' | 'unit' | 'semester' | 'full_year' | 'custom' | 'revision' | 'analytical';
  semesterId?: SemesterId;
  semesterIds?: SemesterId[];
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
  semesterId: SemesterId | 'all';
  title: string;
  description: string;
  config: ExamConfig;
  createdBy: string;
  createdAt: string;
}

export interface ExamAttempt {
  id: string;
  userId: string;
  semesterId?: SemesterId | 'all';
  title: string;
  examType: ExamConfig['examType'];
  config: ExamConfig;
  questionIds: string[];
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
  semesterId?: SemesterId;
  unitId: string;
  lessonId: string;
  topicId: string;
  type: QuestionType;
  prompt: string;
  sourceContext?: string;
  options?: Array<{ id: string; text: string }>;
  optionExplanations?: OptionExplanationItem[];
  matchingPairs?: MatchingPair[];
  sourcePageRef: string;
  studentAnswer: string | boolean | string[] | Record<string, string> | null;
  correctAnswer: string | boolean | string[] | Record<string, string>;
  isCorrect: boolean | null;
  isUnanswered: boolean;
  explanation: string;
  misconceptionNote?: string;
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
  bySemester?: Array<{ semesterId: SemesterId; semesterTitle: string; total: number; correct: number; percent: number }>;
  byUnit: Array<{ unitId: string; unitTitle: string; semesterId?: SemesterId; total: number; correct: number; percent: number }>;
  byTopic: Array<{ topicId: string; topicTitle: string; total: number; correct: number; percent: number }>;
  byType: Array<{ type: QuestionType; total: number; correct: number; percent: number }>;
  weakLessonIds: string[];
  weakTopicIds: string[];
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
  semesterTitle: string;
  explanation: string;
  sourcePageRef: string;
  lastStudentAnswer: unknown;
}

export interface UserProfile {
  id: string;
  email?: string;
  displayName: string;
  role: 'student' | 'admin';
  isDemo: boolean;
  grade: string;
  semester: string;
  createdAt: string;
}

export interface LearningActivityEvent {
  id: string;
  userId: string;
  eventType:
    | 'topic_started'
    | 'topic_content_completed'
    | 'question_answered'
    | 'topic_practice_completed'
    | 'lesson_practice_completed'
    | 'lesson_mastered'
    | 'unit_exam_completed'
    | 'semester_exam_completed'
    | 'full_year_exam_completed'
    | 'revision_session_completed';
  payload: Record<string, unknown>;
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

export interface SemesterProgressSummary {
  id: SemesterId;
  order: number;
  title: string;
  shortTitle: string;
  officialPartLabel: string;
  totalUnits: number;
  totalLessons: number;
  completedLessons: number;
  totalTopics: number;
  studiedTopics: number;
  contentCompletedTopics: number;
  masteredTopics: number;
  totalQuestions: number;
  answeredQuestions: number;
  totalAttempts: number;
  accuracyPercent: number;
  completionPercent: number;
  mistakesOpenCount: number;
}

export interface DashboardSummary {
  user: UserProfile;
  curriculumTitle: string;
  academicYear: string;
  totalQuestions: number;
  totalOriginalQuestions: number;
  totalOfficialTextbookQuestions: number;
  totalAdditionalQuestions: number;
  totalAssessmentQuestions: number;
  totalTopicsCount: number;
  studiedTopicsCount: number;
  contentCompletedTopicsCount: number;
  masteredTopicsCount: number;
  answeredUniqueCount: number;
  totalAttemptsCount: number;
  overallAccuracyPercent: number;
  masteredLessonsCount: number;
  totalLessonsCount: number;
  mistakesOpenCount: number;
  bookmarksCount: number;
  dueRevisionCount: number;
  bySemester: SemesterProgressSummary[];
  lastStudied: {
    semesterId: SemesterId;
    semesterTitle: string;
    lessonId: string;
    lessonTitle: string;
    topicId: string;
    topicTitle: string;
    unitOrder: number;
    lessonOrder: number;
    lastStudiedAt: string;
    contentCompleted: boolean;
  } | null;
  units: Array<{
    id: string;
    semesterId: SemesterId;
    semesterTitle: string;
    order: number;
    title: string;
    totalLessons: number;
    completedLessons: number;
    totalTopics: number;
    contentCompletedTopics: number;
    masteredTopics: number;
    totalQuestions: number;
    answeredQuestions: number;
    accuracyPercent: number;
  }>;
  lessonsInProgress: Array<{
    semesterId: SemesterId;
    semesterTitle: string;
    lessonId: string;
    unitId: string;
    title: string;
    answered: number;
    total: number;
    topicsCompleted: number;
    topicsTotal: number;
    accuracyPercent: number;
    masteryState: string;
  }>;
  weakTopics: Array<{
    semesterId: SemesterId;
    semesterTitle: string;
    topicId: string;
    topicTitle: string;
    lessonId: string;
    lessonTitle: string;
    accuracyPercent: number;
    attemptsCount: number;
  }>;
  recommendedNext: {
    actionType:
      | 'continue_topic'
      | 'practice_topic'
      | 'lesson_assessment'
      | 'review_mistakes'
      | 'start_lesson';
    title: string;
    description: string;
    semesterId?: SemesterId;
    lessonId?: string;
    topicId?: string;
  };
  recentSessions: Array<{
    id: string;
    label: string;
    date: string;
    answeredCount: number;
    totalCount: number;
    kind: 'topic' | 'practice' | 'exam';
    semesterId?: SemesterId | 'all';
  }>;
  aiAvailable: boolean;
  storageMode: 'postgres' | 'dev_json' | 'ephemeral_warning';
}
