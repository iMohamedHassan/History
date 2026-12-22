import type {
  AnswerProvenance,
  CognitiveSkill,
  Difficulty,
  MatchingPair,
  QuestionType,
  SourceClassification,
  VerificationStatus,
} from '../../shared/types';

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: 'اختيار من متعدد',
  true_false: 'صح أو خطأ',
  fill_blank: 'أكمل العبارة',
  short_answer: 'إجابة قصيرة',
  essay: 'سؤال مقالي وتحليلي',
  chronology: 'ترتيب زمني',
  matching: 'توصيل ومطابقة',
  cause_effect: 'سبب ونتيجة',
  comparison: 'مقارنة',
  source_analysis: 'تحليل نص أو وثيقة',
  timeline_reading: 'قراءة خط زمني',
};

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  foundational: 'أساسي',
  intermediate: 'متوسط',
  advanced: 'متقدم وتحليلي',
};

export const SKILL_LABELS: Record<CognitiveSkill, string> = {
  recall: 'التذكر والتحديد',
  understanding: 'الفهم والتفسير',
  cause: 'الأسباب والدوافع',
  consequence: 'النتائج والتبعات',
  chronology: 'التسلسل الزمني',
  comparison: 'المقارنة والتمييز',
  inference: 'الاستنتاج التاريخي',
  evidence: 'الاستدلال بالأدلة',
  source_interpretation: 'تحليل المصادر',
  counterfactual: 'ماذا يحدث إذا',
  essay_construction: 'بناء الإجابة المقالية',
};

export const SOURCE_CLASSIFICATION_LABELS: Record<SourceClassification, string> = {
  user_supplementary_original: 'الملف التكميلي (أصلي)',
  moe_student_book: 'كتاب الطالب الرسمي',
  moe_assessment_book: 'كتاب التقييمات الرسمي',
  derived_supplementary: 'سؤال إضافي مستخلص',
  ai_generated: 'مسودة ذكية مراجَعة',
};

export const PROVENANCE_LABELS: Record<AnswerProvenance, string> = {
  user_pdf_answer_key_p18: 'نموذج إجابة الملف التكميلي (ص 18)',
  derived_from_user_pdf_text: 'مستخلص من نص الملف التكميلي',
  moe_printed_key: 'نموذج إجابة كتاب الوزارة',
  derived_from_moe_student_book: 'مستخلص من نص كتاب الطالب الرسمي',
  generated_suggestion_rubric: 'مقترح استرشادي وفق معايير تصحيح (غير رسمي)',
  human_verified: 'معتمد بشرياً',
};

export const SEMESTER_LABELS: Record<'sem1' | 'sem2' | 'all', string> = {
  sem1: 'الفصل الدراسي الأول',
  sem2: 'الفصل الدراسي الثاني',
  all: 'العام الدراسي كاملاً',
};

export const SEMESTER_SHORT_LABELS: Record<'sem1' | 'sem2' | 'all', string> = {
  sem1: 'الفصل الأول',
  sem2: 'الفصل الثاني',
  all: 'العام الدراسي',
};

export const EXAM_TYPE_LABELS: Record<string, string> = {
  lesson: 'اختبار درس',
  unit: 'اختبار وحدة',
  semester: 'اختبار فصل دراسي',
  full_year: 'اختبار العام الدراسي الشامل',
  custom: 'اختبار مخصص',
  revision: 'اختبار مراجعة',
  analytical: 'اختبار تحليلي متقدم',
};

export const SOURCE_STATUS_LABELS: Record<string, string> = {
  processed: 'تمت المعالجة',
  partially_processed: 'معالج جزئياً',
  awaiting_upload: 'بانتظار الرفع',
  failed: 'تعذرت المعالجة',
};

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  verified: 'موثق',
  needs_review: 'يحتاج مراجعة',
  conflict_flagged: 'تعارض مسجل',
  rejected: 'مرفوض',
};

export const MASTERY_LABELS: Record<string, string> = {
  not_started: 'لم يبدأ',
  learning: 'قيد التعلم',
  practicing: 'قيد التطبيق',
  mastered: 'مُتقَن',
  needs_revision: 'يحتاج مراجعة',
};

export const LEARNING_STATE_LABELS: Record<string, string> = {
  not_started: 'لم يبدأ',
  studying: 'قيد الدراسة',
  content_completed: 'تمت دراسة المحتوى',
  practice_completed: 'تم التطبيق',
  needs_revision: 'يحتاج مراجعة',
  mastered: 'مُتقَن',
};

export const ESSAY_STATUS_LABELS: Record<string, string> = {
  correct: 'إجابة صحيحة بالكامل',
  partial: 'إجابة صحيحة جزئياً',
  incorrect: 'إجابة خاطئة',
  insufficient: 'إجابة غير كافية',
};

export const STORAGE_MODE_LABELS: Record<string, string> = {
  postgres: 'قاعدة بيانات PostgreSQL دائمة',
  dev_json: 'تخزين محلي لبيئة التطوير',
  ephemeral_warning: 'تخزين مؤقت (يُنصح بربط PostgreSQL)',
};

export function formatAnswerForDisplay(
  ans: string | boolean | string[] | Record<string, string> | null | undefined,
  questionType?: QuestionType,
  options?: Array<{ id: string; text: string }>,
  matchingPairs?: MatchingPair[]
): string {
  if (ans === null || ans === undefined || ans === '') return 'لم تُقدَّم إجابة';
  if (typeof ans === 'boolean') return ans ? 'صح' : 'خطأ';
  if (Array.isArray(ans)) {
    return questionType === 'chronology' ? ans.join(' ← ') : ans.join(' / ');
  }
  if (typeof ans === 'object') {
    if (matchingPairs && matchingPairs.length > 0) {
      return matchingPairs
        .map((p) => {
          const val = ans[p.id];
          return `${p.prompt} ← ${val ? val : 'لم يُختَر'}`;
        })
        .join(' · ');
    }
    return Object.entries(ans)
      .map(([, val]) => val)
      .join(' · ');
  }
  if (options && options.length > 0) {
    const match = options.find((o) => o.id === String(ans));
    if (match) return `${match.id} — ${match.text}`;
  }
  return String(ans);
}

export function formatDateAr(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatSecondsClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function expectedBlankCount(prompt: string): number {
  const matches = prompt.match(/\.{4,}|_{3,}/g);
  return matches ? Math.max(1, matches.length) : 1;
}
