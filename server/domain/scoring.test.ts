import assert from 'node:assert/strict';
import test from 'node:test';
import type { Question, QuestionAttempt } from '../../shared/types';
import { ALL_INITIAL_QUESTIONS } from '../data';
import {
  computeTopicMastery,
  evaluateEssayWithRubric,
  evaluateObjectiveAnswer,
  orderQuestionsPedagogically,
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

test('computeTopicMastery separates reading progress from mastery — reading alone never masters a topic', () => {
  const qMap = new Map<string, Question>(ALL_INITIAL_QUESTIONS.map((q) => [q.id, q]));

  // Not started yet
  const m0 = computeTopicMastery('u1-l1-t3', 'u1-l1', 'u1', [], qMap);
  assert.equal(m0.learningState, 'not_started');
  assert.equal(m0.contentCompleted, false);

  // Opened for reading (studying)
  const mStudying = computeTopicMastery('u1-l1-t3', 'u1-l1', 'u1', [], qMap, Date.now(), {
    userId: 'u',
    topicId: 'u1-l1-t3',
    lessonId: 'u1-l1',
    unitId: 'u1',
    startedAt: '2026-12-20T01:00:00Z',
    lastStudiedAt: '2026-12-20T01:01:00Z',
    contentCompletedAt: null,
  });
  assert.equal(mStudying.learningState, 'studying');
  assert.equal(mStudying.contentCompleted, false);
  assert.notEqual(mStudying.masteryLevel, 'mastered');

  // Content read completed, NO practice attempts -> content_completed, NOT mastered!
  const studyDone = {
    userId: 'u',
    topicId: 'u1-l1-t3',
    lessonId: 'u1-l1',
    unitId: 'u1',
    startedAt: '2026-12-20T01:00:00Z',
    lastStudiedAt: '2026-12-20T01:05:00Z',
    contentCompletedAt: '2026-12-20T01:05:00Z',
  };
  const mRead = computeTopicMastery('u1-l1-t3', 'u1-l1', 'u1', [], qMap, Date.now(), studyDone);
  assert.equal(mRead.learningState, 'content_completed');
  assert.equal(mRead.contentCompleted, true);
  assert.notEqual(mRead.masteryLevel, 'mastered');

  const topicQs = ALL_INITIAL_QUESTIONS.filter((q) => q.topicId === 'u1-l1-t3' && q.type !== 'essay');
  const first = topicQs[0];
  const analytical = topicQs.find((q) => q.difficulty !== 'foundational') ?? topicQs[1];

  const oneAttempt: QuestionAttempt[] = [
    {
      id: 'a1', userId: 'u', questionId: first.id, lessonId: first.lessonId, unitId: first.unitId, topicId: first.topicId,
      context: 'topic_practice', studentAnswer: 'ب', isCorrect: true, hintUsed: false, explanationViewed: true,
      timeSpentSeconds: 10, attemptNumber: 1, createdAt: '2026-12-20T01:06:00Z',
    },
  ];
  const m1 = computeTopicMastery('u1-l1-t3', 'u1-l1', 'u1', oneAttempt, qMap, Date.now(), studyDone);
  assert.notEqual(m1.masteryLevel, 'mastered');
  assert.equal(m1.learningState, 'practice_completed');

  // Hint-assisted attempts should not count as independent mastery
  const hintedTwo: QuestionAttempt[] = [
    ...oneAttempt,
    {
      id: 'a2', userId: 'u', questionId: analytical.id, lessonId: analytical.lessonId, unitId: analytical.unitId, topicId: analytical.topicId,
      context: 'topic_practice', studentAnswer: 'ب', isCorrect: true, hintUsed: true, explanationViewed: true,
      timeSpentSeconds: 15, attemptNumber: 1, createdAt: '2026-12-20T01:07:00Z',
    },
  ];
  assert.notEqual(computeTopicMastery('u1-l1-t3', 'u1-l1', 'u1', hintedTwo, qMap, Date.now(), studyDone).masteryLevel, 'mastered');

  // Two independent distinct questions including analytical -> mastered
  const masteredTwo: QuestionAttempt[] = [
    ...oneAttempt,
    {
      id: 'a3', userId: 'u', questionId: analytical.id, lessonId: analytical.lessonId, unitId: analytical.unitId, topicId: analytical.topicId,
      context: 'topic_practice', studentAnswer: 'ب', isCorrect: true, hintUsed: false, explanationViewed: true,
      timeSpentSeconds: 20, attemptNumber: 1, createdAt: '2026-12-20T01:10:00Z',
    },
  ];
  const mMastered = computeTopicMastery('u1-l1-t3', 'u1-l1', 'u1', masteredTwo, qMap, Date.now(), studyDone);
  assert.equal(mMastered.masteryLevel, 'mastered');
  assert.equal(mMastered.learningState, 'mastered');
});

test('orderQuestionsPedagogically orders recall before understanding/cause/chronology and essay last', () => {
  const sample = ALL_INITIAL_QUESTIONS.filter((q) => q.lessonId === 'u1-l1');
  const shuffled = [...sample].reverse();
  const ordered = orderQuestionsPedagogically(shuffled);
  assert.equal(ordered.length, sample.length);
  const firstEssayIdx = ordered.findIndex((q) => q.type === 'essay');
  assert.ok(firstEssayIdx > 0, 'Essays must appear after objective questions');
  for (let i = firstEssayIdx; i < ordered.length; i++) {
    assert.equal(ordered[i].type, 'essay', 'All essay items must be grouped at the end');
  }
  assert.equal(ordered[0].skill, 'recall');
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

test('selectBalancedExamQuestions isolates Semester 2 and never leaks Semester 1 questions', () => {
  const pool = ALL_INITIAL_QUESTIONS.filter((q) => q.publicationStatus === 'published');
  const sem2Pool = pool.filter((q) => q.semesterId === 'sem2');
  const picked = selectBalancedExamQuestions(sem2Pool, ['s2-u4', 's2-u5', 's2-u6'], 15);
  assert.equal(picked.length, 15);
  assert.equal(new Set(picked.map((q) => q.id)).size, 15);
  assert.ok(picked.every((q) => q.semesterId === 'sem2'));
  assert.equal(picked.filter((q) => q.unitId === 's2-u4').length, 5);
  assert.equal(picked.filter((q) => q.unitId === 's2-u5').length, 5);
  assert.equal(picked.filter((q) => q.unitId === 's2-u6').length, 5);
});

test('selectBalancedFullYearExamQuestions balances both semesters with zero duplicates', async () => {
  const { selectBalancedFullYearExamQuestions } = await import('./scoring');
  const pool = ALL_INITIAL_QUESTIONS.filter((q) => q.publicationStatus === 'published');
  const picked = selectBalancedFullYearExamQuestions(pool, ['sem1', 'sem2'], 24);
  assert.equal(picked.length, 24);
  assert.equal(new Set(picked.map((q) => q.id)).size, 24);
  const s1 = picked.filter((q) => q.semesterId === 'sem1');
  const s2 = picked.filter((q) => q.semesterId === 'sem2');
  assert.equal(s1.length, 12);
  assert.equal(s2.length, 12);
  // Every single unit across both semesters represented
  const unitSet = new Set(picked.map((q) => q.unitId));
  for (const uid of ['u1', 'u2', 'u3', 's2-u4', 's2-u5', 's2-u6']) {
    assert.ok(unitSet.has(uid), `Full-year exam missing unit ${uid}`);
  }
});
