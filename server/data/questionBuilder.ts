import type {
  CognitiveSkill,
  Difficulty,
  MatchingPair,
  Question,
  QuestionOption,
  RubricCriterion,
} from '../../shared/types';

const NOW = '2026-12-20T02:45:00Z';

export interface OrigMcqInput {
  id: string;
  unitId: string;
  lessonId: string;
  topicId: string;
  orderInLesson: number;
  prompt: string;
  options: QuestionOption[];
  correctAnswer: string;
  hint: string;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
  pdfPageIndex: number;
  difficulty?: Difficulty;
  skill?: CognitiveSkill;
  needsReviewReason?: string;
}

export function origMcq(i: OrigMcqInput): Question {
  return {
    id: i.id,
    curriculumId: 'eg-bac-g11-s1-hist-2026',
    semesterId: 'sem1',
    unitId: i.unitId,
    lessonId: i.lessonId,
    topicId: i.topicId,
    orderInLesson: i.orderInLesson,
    type: 'mcq',
    prompt: i.prompt,
    originalText: i.prompt,
    options: i.options,
    correctAnswer: i.correctAnswer,
    hint: i.hint,
    explanation: i.explanation,
    conceptNote: i.conceptNote,
    reinforcementNote: i.reinforcementNote,
    difficulty: i.difficulty ?? 'foundational',
    skill: i.skill ?? 'recall',
    sourceClassification: 'user_supplementary_original',
    sourceDocumentId: 'src-user-supplementary',
    sourcePageRef: `الملف التكميلي ص ${i.pdfPageIndex}`,
    pdfPageIndex: i.pdfPageIndex,
    answerProvenance: 'user_pdf_answer_key_p18',
    verificationStatus: i.needsReviewReason ? 'conflict_flagged' : 'verified',
    publicationStatus: 'published',
    isOriginalUserPdf: true,
    needsReviewReason: i.needsReviewReason,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export interface OrigTfInput {
  id: string;
  unitId: string;
  lessonId: string;
  topicId: string;
  orderInLesson: number;
  prompt: string;
  correctAnswer: boolean;
  hint: string;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
  misconceptionSummary?: string;
  pdfPageIndex: number;
  difficulty?: Difficulty;
  skill?: CognitiveSkill;
}

export function origTf(i: OrigTfInput): Question {
  return {
    id: i.id,
    curriculumId: 'eg-bac-g11-s1-hist-2026',
    semesterId: 'sem1',
    unitId: i.unitId,
    lessonId: i.lessonId,
    topicId: i.topicId,
    orderInLesson: i.orderInLesson,
    type: 'true_false',
    prompt: i.prompt,
    originalText: i.prompt,
    correctAnswer: i.correctAnswer,
    hint: i.hint,
    explanation: i.explanation,
    conceptNote: i.conceptNote,
    reinforcementNote: i.reinforcementNote,
    misconceptionSummary: i.misconceptionSummary,
    difficulty: i.difficulty ?? 'foundational',
    skill: i.skill ?? 'understanding',
    sourceClassification: 'user_supplementary_original',
    sourceDocumentId: 'src-user-supplementary',
    sourcePageRef: `الملف التكميلي ص ${i.pdfPageIndex}`,
    pdfPageIndex: i.pdfPageIndex,
    answerProvenance: 'user_pdf_answer_key_p18',
    verificationStatus: 'verified',
    publicationStatus: 'published',
    isOriginalUserPdf: true,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export interface OrigFillInput {
  id: string;
  unitId: string;
  lessonId: string;
  topicId: string;
  orderInLesson: number;
  prompt: string;
  correctAnswer: string | string[];
  acceptedAnswers?: string[];
  hint: string;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
  pdfPageIndex: number;
  difficulty?: Difficulty;
  skill?: CognitiveSkill;
  needsReviewReason?: string;
}

export function origFill(i: OrigFillInput): Question {
  return {
    id: i.id,
    curriculumId: 'eg-bac-g11-s1-hist-2026',
    semesterId: 'sem1',
    unitId: i.unitId,
    lessonId: i.lessonId,
    topicId: i.topicId,
    orderInLesson: i.orderInLesson,
    type: 'fill_blank',
    prompt: i.prompt,
    originalText: i.prompt,
    correctAnswer: i.correctAnswer,
    acceptedAnswers: i.acceptedAnswers,
    hint: i.hint,
    explanation: i.explanation,
    conceptNote: i.conceptNote,
    reinforcementNote: i.reinforcementNote,
    difficulty: i.difficulty ?? 'foundational',
    skill: i.skill ?? 'recall',
    sourceClassification: 'user_supplementary_original',
    sourceDocumentId: 'src-user-supplementary',
    sourcePageRef: `الملف التكميلي ص ${i.pdfPageIndex}`,
    pdfPageIndex: i.pdfPageIndex,
    answerProvenance: 'user_pdf_answer_key_p18',
    verificationStatus: i.needsReviewReason ? 'conflict_flagged' : 'verified',
    publicationStatus: 'published',
    isOriginalUserPdf: true,
    needsReviewReason: i.needsReviewReason,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export interface OrigEssayInput {
  id: string;
  unitId: string;
  lessonId: string;
  topicId: string;
  orderInLesson: number;
  prompt: string;
  hint: string;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
  modelAnswerOutline: string;
  rubric: RubricCriterion[];
  pdfPageIndex: number;
  difficulty?: Difficulty;
  skill?: CognitiveSkill;
}

export function origEssay(i: OrigEssayInput): Question {
  return {
    id: i.id,
    curriculumId: 'eg-bac-g11-s1-hist-2026',
    semesterId: 'sem1',
    unitId: i.unitId,
    lessonId: i.lessonId,
    topicId: i.topicId,
    orderInLesson: i.orderInLesson,
    type: 'essay',
    prompt: i.prompt,
    originalText: i.prompt,
    correctAnswer: i.modelAnswerOutline,
    hint: i.hint,
    explanation: i.explanation,
    conceptNote: i.conceptNote,
    reinforcementNote: i.reinforcementNote,
    modelAnswerOutline: i.modelAnswerOutline,
    rubric: i.rubric,
    difficulty: i.difficulty ?? 'advanced',
    skill: i.skill ?? 'essay_construction',
    sourceClassification: 'user_supplementary_original',
    sourceDocumentId: 'src-user-supplementary',
    sourcePageRef: `الملف التكميلي ص ${i.pdfPageIndex}`,
    pdfPageIndex: i.pdfPageIndex,
    answerProvenance: 'generated_suggestion_rubric',
    verificationStatus: 'needs_review',
    publicationStatus: 'published',
    isOriginalUserPdf: true,
    needsReviewReason: 'الملف التكميلي لا يحتوي على نموذج إجابة رسمي للأسئلة المقالية؛ الإرشاد والمعايير مقترحة ومستمدة من نص الملخص بانتظار المراجعة وكتاب الطالب الرسمي.',
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export interface ExtraQuestionInput {
  id: string;
  unitId: string;
  lessonId: string;
  topicId: string;
  type: Question['type'];
  prompt: string;
  sourceContext?: string;
  options?: QuestionOption[];
  chronologyItems?: string[];
  matchingPairs?: MatchingPair[];
  correctAnswer: Question['correctAnswer'];
  acceptedAnswers?: string[];
  hint: string;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
  modelAnswerOutline?: string;
  rubric?: RubricCriterion[];
  difficulty: Difficulty;
  skill: CognitiveSkill;
  pdfPageIndex: number;
}

export function extraQ(i: ExtraQuestionInput): Question {
  return {
    id: i.id,
    curriculumId: 'eg-bac-g11-s1-hist-2026',
    semesterId: 'sem1',
    unitId: i.unitId,
    lessonId: i.lessonId,
    topicId: i.topicId,
    type: i.type,
    prompt: i.prompt,
    originalText: i.prompt,
    sourceContext: i.sourceContext,
    options: i.options,
    chronologyItems: i.chronologyItems,
    matchingPairs: i.matchingPairs,
    correctAnswer: i.correctAnswer,
    acceptedAnswers: i.acceptedAnswers,
    hint: i.hint,
    explanation: i.explanation,
    conceptNote: i.conceptNote,
    reinforcementNote: i.reinforcementNote,
    modelAnswerOutline: i.modelAnswerOutline,
    rubric: i.rubric,
    difficulty: i.difficulty,
    skill: i.skill,
    sourceClassification: 'derived_supplementary',
    sourceDocumentId: 'src-user-supplementary',
    sourcePageRef: `مُشتق من الملف التكميلي ص ${i.pdfPageIndex}`,
    pdfPageIndex: i.pdfPageIndex,
    answerProvenance: i.type === 'essay' ? 'generated_suggestion_rubric' : 'derived_from_user_pdf_text',
    verificationStatus: 'verified',
    publicationStatus: 'published',
    isOriginalUserPdf: false,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export interface Sem2QuestionInput {
  id: string;
  unitId: string;
  lessonId: string;
  topicId: string;
  orderInLesson?: number;
  type: Question['type'];
  prompt: string;
  sourceContext?: string;
  options?: QuestionOption[];
  chronologyItems?: string[];
  matchingPairs?: MatchingPair[];
  correctAnswer: Question['correctAnswer'];
  acceptedAnswers?: string[];
  hint: string;
  explanation: string;
  conceptNote: string;
  reinforcementNote: string;
  modelAnswerOutline?: string;
  rubric?: RubricCriterion[];
  difficulty: Difficulty;
  skill: CognitiveSkill;
  pdfPageIndex: number;
  sourcePageLabel?: string;
  needsReviewReason?: string;
}

/**
 * Printed exercise/assessment question taken from official MOE Student Book Part 2.
 * Part 2 has no printed answer key at the back, so answers are honestly tagged
 * as 'derived_from_moe_student_book' (or 'generated_suggestion_rubric' for essays).
 */
export function s2MoeQ(i: Sem2QuestionInput): Question {
  const isEssay = i.type === 'essay';
  return {
    id: i.id,
    curriculumId: 'eg-bac-g11-s1-hist-2026',
    semesterId: 'sem2',
    unitId: i.unitId,
    lessonId: i.lessonId,
    topicId: i.topicId,
    orderInLesson: i.orderInLesson,
    type: i.type,
    prompt: i.prompt,
    originalText: i.prompt,
    sourceContext: i.sourceContext,
    options: i.options,
    chronologyItems: i.chronologyItems,
    matchingPairs: i.matchingPairs,
    correctAnswer: i.correctAnswer,
    acceptedAnswers: i.acceptedAnswers,
    hint: i.hint,
    explanation: i.explanation,
    conceptNote: i.conceptNote,
    reinforcementNote: i.reinforcementNote,
    modelAnswerOutline: i.modelAnswerOutline,
    rubric: i.rubric,
    difficulty: i.difficulty,
    skill: i.skill,
    sourceClassification: 'moe_student_book',
    sourceDocumentId: 'src-moe-student-book-part2',
    sourcePageRef: i.sourcePageLabel ?? `الجزء الثاني ص ${i.pdfPageIndex}`,
    pdfPageIndex: i.pdfPageIndex,
    answerProvenance: isEssay ? 'generated_suggestion_rubric' : 'derived_from_moe_student_book',
    verificationStatus: i.needsReviewReason
      ? 'conflict_flagged'
      : isEssay
        ? 'needs_review'
        : 'verified',
    publicationStatus: 'published',
    isOriginalUserPdf: false,
    isOfficialTextbookQuestion: true,
    needsReviewReason:
      i.needsReviewReason ??
      (isEssay
        ? 'كتاب الطالب الرسمي (الجزء الثاني) لا يتضمن نموذج إجابة مطبوعاً للأسئلة المقالية؛ الإرشاد والمعايير مستمدة من نص الدرس.'
        : undefined),
    createdAt: NOW,
    updatedAt: NOW,
  };
}

/**
 * Supplementary practice question derived strictly from official MOE Student Book Part 2 text
 * to guarantee full topic coverage and mastery eligibility across every Semester 2 topic.
 */
export function s2DerivedQ(i: Sem2QuestionInput): Question {
  const isEssay = i.type === 'essay';
  return {
    id: i.id,
    curriculumId: 'eg-bac-g11-s1-hist-2026',
    semesterId: 'sem2',
    unitId: i.unitId,
    lessonId: i.lessonId,
    topicId: i.topicId,
    orderInLesson: i.orderInLesson,
    type: i.type,
    prompt: i.prompt,
    originalText: i.prompt,
    sourceContext: i.sourceContext,
    options: i.options,
    chronologyItems: i.chronologyItems,
    matchingPairs: i.matchingPairs,
    correctAnswer: i.correctAnswer,
    acceptedAnswers: i.acceptedAnswers,
    hint: i.hint,
    explanation: i.explanation,
    conceptNote: i.conceptNote,
    reinforcementNote: i.reinforcementNote,
    modelAnswerOutline: i.modelAnswerOutline,
    rubric: i.rubric,
    difficulty: i.difficulty,
    skill: i.skill,
    sourceClassification: 'derived_supplementary',
    sourceDocumentId: 'src-moe-student-book-part2',
    sourcePageRef: i.sourcePageLabel ?? `مُشتق من الجزء الثاني ص ${i.pdfPageIndex}`,
    pdfPageIndex: i.pdfPageIndex,
    answerProvenance: isEssay ? 'generated_suggestion_rubric' : 'derived_from_moe_student_book',
    verificationStatus: 'verified',
    publicationStatus: 'published',
    isOriginalUserPdf: false,
    isOfficialTextbookQuestion: false,
    needsReviewReason: i.needsReviewReason,
    createdAt: NOW,
    updatedAt: NOW,
  };
}

export interface Sem1AssessmentInput {
  id: string;
  unitId: string;
  lessonId: string;
  topicId: string;
  orderInLesson?: number;
  type: Question['type'];
  prompt: string;
  sourceContext?: string;
  options?: QuestionOption[];
  chronologyItems?: string[];
  matchingPairs?: MatchingPair[];
  correctAnswer: Question['correctAnswer'];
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
  pdfPageIndex: number;
  periodLabel?: string;
  needsReviewReason?: string;
}

/**
 * Verbatim question extracted from the official MOE Performance & Assessment Book
 * (EgyptianHistory-Ar-EB-Assessments-1.pdf, 88 pages, Semester 1).
 * The official Assessment Book contains NO printed answer key, so answers are honestly
 * labeled 'derived_from_moe_student_book' (or 'generated_suggestion_rubric' for essays).
 */
export function moeAssessmentQ(i: Sem1AssessmentInput): Question {
  const isEssay = i.type === 'essay';
  const pageRef = i.periodLabel
    ? `كتاب الأداءات والتقييمات ص ${i.pdfPageIndex} (${i.periodLabel})`
    : `كتاب الأداءات والتقييمات ص ${i.pdfPageIndex}`;
  return {
    id: i.id,
    curriculumId: 'eg-bac-g11-s1-hist-2026',
    semesterId: 'sem1',
    unitId: i.unitId,
    lessonId: i.lessonId,
    topicId: i.topicId,
    orderInLesson: i.orderInLesson,
    type: i.type,
    prompt: i.prompt,
    originalText: i.prompt,
    sourceContext: i.sourceContext,
    options: i.options,
    chronologyItems: i.chronologyItems,
    matchingPairs: i.matchingPairs,
    correctAnswer: i.correctAnswer,
    acceptedAnswers: i.acceptedAnswers,
    hint: i.hint,
    explanation: i.explanation,
    conceptNote: i.conceptNote,
    reinforcementNote: i.reinforcementNote,
    misconceptionSummary: i.misconceptionSummary,
    modelAnswerOutline: i.modelAnswerOutline,
    rubric: i.rubric,
    difficulty: i.difficulty,
    skill: i.skill,
    sourceClassification: 'moe_assessment_book',
    sourceDocumentId: 'src-moe-assessment-book',
    sourcePageRef: pageRef,
    pdfPageIndex: i.pdfPageIndex,
    answerProvenance: isEssay ? 'generated_suggestion_rubric' : 'derived_from_moe_student_book',
    verificationStatus: i.needsReviewReason ? 'conflict_flagged' : isEssay ? 'needs_review' : 'verified',
    publicationStatus: 'published',
    isOriginalUserPdf: false,
    isOfficialTextbookQuestion: true,
    needsReviewReason:
      i.needsReviewReason ??
      (isEssay
        ? 'كتاب الأداءات والتقييمات الرسمي لا يتضمن نموذج إجابة مطبوعاً؛ الإجابة النموذجية ومعايير التصحيح مقترحة ومستمدة من محتوى المنهج.'
        : undefined),
    createdAt: '2026-12-21T02:00:00Z',
    updatedAt: '2026-12-21T02:00:00Z',
  };
}

/**
 * Targeted supplementary question filling content gaps inside Semester 1 topics
 * (e.g., Constitution 2014 details, thin topics, True/False with correction).
 * Strictly tagged 'derived_supplementary' — never attributed to the Ministry Assessment Book.
 */
export function sem1GapQ(i: Sem1AssessmentInput): Question {
  const isEssay = i.type === 'essay';
  return {
    id: i.id,
    curriculumId: 'eg-bac-g11-s1-hist-2026',
    semesterId: 'sem1',
    unitId: i.unitId,
    lessonId: i.lessonId,
    topicId: i.topicId,
    orderInLesson: i.orderInLesson,
    type: i.type,
    prompt: i.prompt,
    originalText: i.prompt,
    sourceContext: i.sourceContext,
    options: i.options,
    chronologyItems: i.chronologyItems,
    matchingPairs: i.matchingPairs,
    correctAnswer: i.correctAnswer,
    acceptedAnswers: i.acceptedAnswers,
    hint: i.hint,
    explanation: i.explanation,
    conceptNote: i.conceptNote,
    reinforcementNote: i.reinforcementNote,
    misconceptionSummary: i.misconceptionSummary,
    modelAnswerOutline: i.modelAnswerOutline,
    rubric: i.rubric,
    difficulty: i.difficulty,
    skill: i.skill,
    sourceClassification: 'derived_supplementary',
    sourceDocumentId: 'src-user-supplementary',
    sourcePageRef: `مُشتق من الملف التكميلي ص ${i.pdfPageIndex}`,
    pdfPageIndex: i.pdfPageIndex,
    answerProvenance: isEssay ? 'generated_suggestion_rubric' : 'derived_from_user_pdf_text',
    verificationStatus: 'verified',
    publicationStatus: 'published',
    isOriginalUserPdf: false,
    isOfficialTextbookQuestion: false,
    createdAt: '2026-12-21T02:00:00Z',
    updatedAt: '2026-12-21T02:00:00Z',
  };
}

