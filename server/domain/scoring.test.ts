import assert from 'node:assert/strict';
import test from 'node:test';
import type { Question, QuestionAttempt } from '../../shared/types';
import { ALL_INITIAL_QUESTIONS } from '../data';
import {
  computeTopicMastery,
  evaluateEssayWithRubric,
  evaluateObjectiveAnswer,
  selectBalancedExamQuestions,
} from './scoring';

test('evaluateObjectiveAnswer grades MCQ, true/false, fill_blank, multi-blank, chronology, and matching', () => {
  const mcq = ALL_INITIAL_QUESTIONS.find((q) => q.id === 'orig-u1l1-mcq1')!;
  assert.equal(evaluateObjectiveAnswer(mcq, 'ب').isCorrect, true);
  assert.equal(evaluateObjectiveAnswer(mcq, 'أ').isCorrect, false);

  const tf = ALL_INITIAL_QUESTIONS.find((q) => q.id === 'orig-u1l1-tf1')!;
  assert.equal(evaluateObjectiveAnswer(tf, false).isCorrect, true);
  assert.equal(evaluateObjectiveAnswer(tf, true).isCorrect, false);

  const multiFill = ALL_INITIAL_QUESTIONS.find((q) => q.id === 'orig-u1l1-fill1')!;
  assert.equal(evaluateObjectiveAnswer(multiFill, ['1899', '1925']).isCorrect, true);
  assert.equal(evaluateObjectiveAnswer(multiFill, ['1906', '1925']).isCorrect, false);

  const chron = ALL_INITIAL_QUESTIONS.find((q) => q.id === 'ext-u1l1-01')!;
  assert.equal(evaluateObjectiveAnswer(chron, chron.correctAnswer as string[]).isCorrect, true);
  assert.equal(
    evaluateObjectiveAnswer(chron, [...(chron.correctAnswer as string[])].reverse()).isCorrect,
    false
  );

  const match = ALL_INITIAL_QUESTIONS.find((q) => q.id === 'ext-u1l1-02')!;
  assert.equal(evaluateObjectiveAnswer(match, match.correctAnswer as Record<string, string>).isCorrect, true);
  assert.equal(evaluateObjectiveAnswer(match, { p1: 'خطأ', p2: 'خطأ', p3: 'خطأ' }).isCorrect, false);
});

test('evaluateEssayWithRubric returns formative rubric feedback explicitly marked non-official', () => {
  const essay = ALL_INITIAL_QUESTIONS.find((q) => q.id === 'orig-u1l1-essay1')!;
  const ev = evaluateEssayWithRubric(
    essay,
    'فرض نهر النيل التعاون الجماعي لبناء السدود وشق الترع وتنظيم الري مما عجّل بظهور سلطة مركزية منظمة.'
  );
  assert.equal(ev.isOfficialGrade, false);
  assert.equal(ev.source, 'rubric_heuristic');
  assert.ok(ev.formativeScore >= 3);
  assert.equal(ev.maxScore, 4);
});

test('computeTopicMastery never marks a topic mastered from a single lucky answer', () => {
  const qMap = new Map<string, Question>(ALL_INITIAL_QUESTIONS.map((q) => [q.id, q]));
  const topicQs = ALL_INITIAL_QUESTIONS.filter((q) => q.topicId === 'u1-l1-t3' && q.type !== 'essay');
  const first = topicQs[0];
  const analytical = topicQs.find((q) => q.difficulty !== 'foundational') ?? topicQs[1];

  const oneAttempt: QuestionAttempt[] = [
    {
      id: 'a1', userId: 'u', questionId: first.id, lessonId: first.lessonId, unitId: first.unitId, topicId: first.topicId,
      context: 'practice', studentAnswer: 'ب', isCorrect: true, hintUsed: false, explanationViewed: true,
      timeSpentSeconds: 10, attemptNumber: 1, createdAt: '2026-12-20T01:00:00Z',
    },
  ];
  const m1 = computeTopicMastery('u1-l1-t3', 'u1-l1', 'u1', oneAttempt, qMap);
  assert.notEqual(m1.masteryLevel, 'mastered');

  // Hint-assisted attempts should not count as independent mastery
  const hintedTwo: QuestionAttempt[] = [
    ...oneAttempt,
    {
      id: 'a2', userId: 'u', questionId: analytical.id, lessonId: analytical.lessonId, unitId: analytical.unitId, topicId: analytical.topicId,
      context: 'practice', studentAnswer: 'ب', isCorrect: true, hintUsed: true, explanationViewed: true,
      timeSpentSeconds: 15, attemptNumber: 1, createdAt: '2026-12-20T01:05:00Z',
    },
  ];
  assert.notEqual(computeTopicMastery('u1-l1-t3', 'u1-l1', 'u1', hintedTwo, qMap).masteryLevel, 'mastered');

  // Two independent distinct questions including analytical -> mastered
  const masteredTwo: QuestionAttempt[] = [
    ...oneAttempt,
    {
      id: 'a3', userId: 'u', questionId: analytical.id, lessonId: analytical.lessonId, unitId: analytical.unitId, topicId: analytical.topicId,
      context: 'practice', studentAnswer: 'ب', isCorrect: true, hintUsed: false, explanationViewed: true,
      timeSpentSeconds: 20, attemptNumber: 1, createdAt: '2026-12-20T01:10:00Z',
    },
  ];
  assert.equal(computeTopicMastery('u1-l1-t3', 'u1-l1', 'u1', masteredTwo, qMap).masteryLevel, 'mastered');
});

test('selectBalancedExamQuestions avoids duplicates and distributes across all 3 units', () => {
  const pool = ALL_INITIAL_QUESTIONS.filter((q) => q.publicationStatus === 'published');
  const picked = selectBalancedExamQuestions(pool, ['u1', 'u2', 'u3'], 18);
  assert.equal(picked.length, 18);
  assert.equal(new Set(picked.map((q) => q.id)).size, 18);
  assert.equal(picked.filter((q) => q.unitId === 'u1').length, 6);
  assert.equal(picked.filter((q) => q.unitId === 'u2').length, 6);
  assert.equal(picked.filter((q) => q.unitId === 'u3').length, 6);
});
