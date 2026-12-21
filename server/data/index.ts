import type { Curriculum, ExamTemplate, Question, Semester, Unit } from '../../shared/types';
import { INITIAL_CURRICULUM as BASE_CURRICULUM } from './curriculum';
import { ASSESSMENT_BOOK_U1 } from './assessmentBookU1';
import { ASSESSMENT_BOOK_U2 } from './assessmentBookU2';
import { ASSESSMENT_BOOK_U3 } from './assessmentBookU3';
import { SEM1_GAP_QUESTIONS } from './sem1GapQuestions';
import { UNIT1_QUESTIONS } from './questionsUnit1';
import { UNIT2_QUESTIONS } from './questionsUnit2';
import { UNIT3_QUESTIONS } from './questionsUnit3';
import { SEMESTER_2_UNITS } from './semester2Curriculum';
import { SEMESTER_2_UNIT4_QUESTIONS } from './semester2QuestionsU4';
import { SEMESTER_2_UNIT5_QUESTIONS } from './semester2QuestionsU5';
import { SEMESTER_2_UNIT6_QUESTIONS } from './semester2QuestionsU6';
import { INITIAL_CONFLICTS, INITIAL_SOURCES } from './sources';
import { enrichCurriculumWithTopicContent } from './topicContent';

function tagSemesterUnits(units: Unit[], semesterId: 'sem1' | 'sem2'): Unit[] {
  return units.map((unit) => ({
    ...unit,
    semesterId,
    lessons: unit.lessons.map((lesson) => ({
      ...lesson,
      semesterId,
      topics: lesson.topics.map((topic) => ({
        ...topic,
        semesterId,
      })),
    })),
  }));
}

const enrichedSem1 = enrichCurriculumWithTopicContent({ ...BASE_CURRICULUM, semesters: [] });
const sem1Units = tagSemesterUnits(enrichedSem1.units, 'sem1');
const sem2Units = tagSemesterUnits(SEMESTER_2_UNITS, 'sem2');

export const INITIAL_SEMESTERS: Semester[] = [
  {
    id: 'sem1',
    order: 1,
    title: 'الفصل الدراسي الأول',
    shortTitle: 'الفصل الأول',
    subtitle: 'الوحدات الأولى والثانية والثالثة — بناء الدولة المصرية، تحولات القوة، وقضايا التحرر الوطني.',
    officialPartLabel: 'كتاب الطالب الرسمي — الجزء الأول (127 صفحة)',
    sourceDocumentId: 'src-moe-student-book',
    totalSourcePages: 127,
    published: true,
    units: sem1Units,
  },
  {
    id: 'sem2',
    order: 2,
    title: 'الفصل الدراسي الثاني',
    shortTitle: 'الفصل الثاني',
    subtitle: 'الوحدات الرابعة والخامسة والسادسة — الحروب العالمية، مصر والقضية الفلسطينية، والسلام العالمي.',
    officialPartLabel: 'كتاب الطالب الرسمي — الجزء الثاني (114 صفحة)',
    sourceDocumentId: 'src-moe-student-book-part2',
    totalSourcePages: 114,
    published: true,
    units: sem2Units,
  },
];

export const INITIAL_CURRICULUM: Curriculum = {
  ...enrichedSem1,
  semester: 'الفصلان الدراسيان الأول والثاني',
  title: 'التاريخ الوطني — الصف الثاني الثانوي (العام الدراسي الكامل 2026–2027)',
  semesters: INITIAL_SEMESTERS,
  units: [...sem1Units, ...sem2Units],
};

export const ALL_SEMESTER_1_QUESTIONS: Question[] = [
  ...UNIT1_QUESTIONS,
  ...UNIT2_QUESTIONS,
  ...UNIT3_QUESTIONS,
  ...ASSESSMENT_BOOK_U1,
  ...ASSESSMENT_BOOK_U2,
  ...ASSESSMENT_BOOK_U3,
  ...SEM1_GAP_QUESTIONS,
].map((q) => ({ ...q, semesterId: 'sem1' }));

export const ALL_SEMESTER_2_QUESTIONS: Question[] = [
  ...SEMESTER_2_UNIT4_QUESTIONS,
  ...SEMESTER_2_UNIT5_QUESTIONS,
  ...SEMESTER_2_UNIT6_QUESTIONS,
].map((q) => ({ ...q, semesterId: 'sem2' }));

export const ALL_INITIAL_QUESTIONS: Question[] = [
  ...ALL_SEMESTER_1_QUESTIONS,
  ...ALL_SEMESTER_2_QUESTIONS,
];

export const INITIAL_EXAM_TEMPLATES: ExamTemplate[] = [
  // ---- Full Academic Year ----
  {
    id: 'tpl-full-year-balanced',
    semesterId: 'all',
    title: 'اختبار العام الدراسي الشامل (الفصلان الأول والثاني)',
    description: 'يوازن تلقائياً بين الفصل الدراسي الأول والفصل الدراسي الثاني دون تكرار أي سؤال، لتقييم الإتقان الشامل للعام الدراسي.',
    config: {
      title: 'اختبار العام الدراسي الشامل',
      examType: 'full_year',
      semesterIds: ['sem1', 'sem2'],
      unitIds: ['u1', 'u2', 'u3', 's2-u4', 's2-u5', 's2-u6'],
      questionCount: 24,
      durationMinutes: 45,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T03:45:00Z',
  },
  // ---- Semester 1 Templates (Preserved) ----
  {
    id: 'tpl-semester-balanced',
    semesterId: 'sem1',
    title: 'اختبار الفصل الدراسي الأول الشامل (متوازن)',
    description: 'يغطي الوحدات الثلاث الأولى بتوزيع متوازن مع تنوع في المهارات ومستويات الصعوبة دون تكرار.',
    config: {
      title: 'اختبار الفصل الدراسي الأول الشامل',
      examType: 'semester',
      semesterId: 'sem1',
      unitIds: ['u1', 'u2', 'u3'],
      questionCount: 24,
      durationMinutes: 40,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T02:45:00Z',
  },
  {
    id: 'tpl-analytical-advanced',
    semesterId: 'sem1',
    title: 'اختبار التحليل والاستدلال — الفصل الأول',
    description: 'يركز على الأسئلة المتوسطة والمتقدمة في المقارنة والسبب والنتيجة وتحليل النصوص ضمن الفصل الأول.',
    config: {
      title: 'اختبار التحليل والاستدلال — الفصل الأول',
      examType: 'analytical',
      semesterId: 'sem1',
      unitIds: ['u1', 'u2', 'u3'],
      difficulties: ['intermediate', 'advanced'],
      questionCount: 15,
      durationMinutes: 30,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T02:45:00Z',
  },
  {
    id: 'tpl-unit1-check',
    semesterId: 'sem1',
    title: 'اختبار الوحدة الأولى: مصر بين الماضي والحاضر',
    description: 'تقييم متكامل لجميع دروس الوحدة الأولى الأربعة.',
    config: {
      title: 'اختبار الوحدة الأولى',
      examType: 'unit',
      semesterId: 'sem1',
      unitIds: ['u1'],
      questionCount: 16,
      durationMinutes: 25,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T02:45:00Z',
  },
  {
    id: 'tpl-unit2-check',
    semesterId: 'sem1',
    title: 'اختبار الوحدة الثانية: تحولات القوة وبناء الوعي',
    description: 'تقييم متكامل لجميع دروس الوحدة الثانية الأربعة.',
    config: {
      title: 'اختبار الوحدة الثانية',
      examType: 'unit',
      semesterId: 'sem1',
      unitIds: ['u2'],
      questionCount: 16,
      durationMinutes: 25,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T02:45:00Z',
  },
  {
    id: 'tpl-unit3-check',
    semesterId: 'sem1',
    title: 'اختبار الوحدة الثالثة: مصر وقضايا التحرر الوطني',
    description: 'تقييم متكامل لجميع دروس الوحدة الثالثة الأربعة.',
    config: {
      title: 'اختبار الوحدة الثالثة',
      examType: 'unit',
      semesterId: 'sem1',
      unitIds: ['u3'],
      questionCount: 16,
      durationMinutes: 25,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T02:45:00Z',
  },
  // ---- Semester 2 Templates ----
  {
    id: 'tpl-sem2-balanced',
    semesterId: 'sem2',
    title: 'اختبار الفصل الدراسي الثاني الشامل (متوازن)',
    description: 'يغطي الوحدات الرابعة والخامسة والسادسة بتوزيع متوازن من منهج الجزء الثاني الرسمي دون تكرار.',
    config: {
      title: 'اختبار الفصل الدراسي الثاني الشامل',
      examType: 'semester',
      semesterId: 'sem2',
      unitIds: ['s2-u4', 's2-u5', 's2-u6'],
      questionCount: 24,
      durationMinutes: 40,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'tpl-sem2-analytical',
    semesterId: 'sem2',
    title: 'اختبار التحليل والوثائق — الفصل الثاني',
    description: 'يركز على الأسئلة المتوسطة والمتقدمة والوثائقية (بلفور، السادات، قادش، طابا، العدل الدولية) ضمن الفصل الثاني.',
    config: {
      title: 'اختبار التحليل والوثائق — الفصل الثاني',
      examType: 'analytical',
      semesterId: 'sem2',
      unitIds: ['s2-u4', 's2-u5', 's2-u6'],
      difficulties: ['intermediate', 'advanced'],
      questionCount: 15,
      durationMinutes: 30,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'tpl-sem2-unit4',
    semesterId: 'sem2',
    title: 'اختبار الوحدة الرابعة: الحروب العالمية والحرب الباردة',
    description: 'تقييم متكامل لجميع دروس الوحدة الرابعة الأربعة.',
    config: {
      title: 'اختبار الوحدة الرابعة',
      examType: 'unit',
      semesterId: 'sem2',
      unitIds: ['s2-u4'],
      questionCount: 14,
      durationMinutes: 25,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'tpl-sem2-unit5',
    semesterId: 'sem2',
    title: 'اختبار الوحدة الخامسة: مصر والقضية الفلسطينية',
    description: 'تقييم متكامل لجميع دروس الوحدة الخامسة الأربعة وحرب أكتوبر 1973م.',
    config: {
      title: 'اختبار الوحدة الخامسة',
      examType: 'unit',
      semesterId: 'sem2',
      unitIds: ['s2-u5'],
      questionCount: 14,
      durationMinutes: 25,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T03:45:00Z',
  },
  {
    id: 'tpl-sem2-unit6',
    semesterId: 'sem2',
    title: 'اختبار الوحدة السادسة: السلام العالمي والمنظمات الدولية',
    description: 'تقييم متكامل لجميع دروس الوحدة السادسة الأربعة ودور مصر في دعم السلام.',
    config: {
      title: 'اختبار الوحدة السادسة',
      examType: 'unit',
      semesterId: 'sem2',
      unitIds: ['s2-u6'],
      questionCount: 14,
      durationMinutes: 25,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T03:45:00Z',
  },
];

export { INITIAL_CONFLICTS, INITIAL_SOURCES };
