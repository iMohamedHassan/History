import type { ExamTemplate, Question } from '../../shared/types';
import { INITIAL_CURRICULUM as BASE_CURRICULUM } from './curriculum';
import { UNIT1_QUESTIONS } from './questionsUnit1';
import { UNIT2_QUESTIONS } from './questionsUnit2';
import { UNIT3_QUESTIONS } from './questionsUnit3';
import { INITIAL_CONFLICTS, INITIAL_SOURCES } from './sources';
import { enrichCurriculumWithTopicContent } from './topicContent';

export const INITIAL_CURRICULUM = enrichCurriculumWithTopicContent(BASE_CURRICULUM);

export const ALL_INITIAL_QUESTIONS: Question[] = [
  ...UNIT1_QUESTIONS,
  ...UNIT2_QUESTIONS,
  ...UNIT3_QUESTIONS,
];

export const INITIAL_EXAM_TEMPLATES: ExamTemplate[] = [
  {
    id: 'tpl-semester-balanced',
    title: 'اختبار الفصل الدراسي الأول الشامل (متوازن)',
    description: 'يغطي الوحدات الثلاث بتوزيع متوازن مع تنوع في المهارات ومستويات الصعوبة دون تكرار.',
    config: {
      title: 'اختبار الفصل الدراسي الأول الشامل',
      examType: 'semester',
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
    title: 'اختبار التحليل والاستدلال المتقدم',
    description: 'يركز على الأسئلة المتوسطة والمتقدمة في المقارنة، السبب والنتيجة، تحليل النصوص، والتسلسل الزمني.',
    config: {
      title: 'اختبار التحليل والاستدلال المتقدم',
      examType: 'analytical',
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
    title: 'اختبار الوحدة الأولى: مصر بين الماضي والحاضر',
    description: 'تقييم متكامل لجميع دروس الوحدة الأولى الأربعة.',
    config: {
      title: 'اختبار الوحدة الأولى',
      examType: 'unit',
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
    title: 'اختبار الوحدة الثانية: تحولات القوة وبناء الوعي',
    description: 'تقييم متكامل لجميع دروس الوحدة الثانية الأربعة.',
    config: {
      title: 'اختبار الوحدة الثانية',
      examType: 'unit',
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
    title: 'اختبار الوحدة الثالثة: مصر وقضايا التحرر الوطني',
    description: 'تقييم متكامل لجميع دروس الوحدة الثالثة الأربعة.',
    config: {
      title: 'اختبار الوحدة الثالثة',
      examType: 'unit',
      unitIds: ['u3'],
      questionCount: 16,
      durationMinutes: 25,
      includeEssays: true,
    },
    createdBy: 'system',
    createdAt: '2026-12-20T02:45:00Z',
  },
];

export { INITIAL_CONFLICTS, INITIAL_SOURCES };
