import assert from 'node:assert/strict';
import test from 'node:test';
import { ALL_INITIAL_QUESTIONS, INITIAL_CONFLICTS, INITIAL_CURRICULUM, INITIAL_SOURCES } from '../data';

test('curriculum contains exactly 3 units and 12 lessons', () => {
  assert.equal(INITIAL_CURRICULUM.units.length, 3);
  const lessons = INITIAL_CURRICULUM.units.flatMap((u) => u.lessons);
  assert.equal(lessons.length, 12);
});

test('source manifest accounts for all 4 documents honestly', () => {
  assert.equal(INITIAL_SOURCES.length, 4);
  const supp = INITIAL_SOURCES.find((s) => s.id === 'src-user-supplementary')!;
  assert.equal(supp.totalPages, 18);
  assert.equal(supp.processedPages, 18);
  assert.equal(supp.status, 'processed');

  const moeBook = INITIAL_SOURCES.find((s) => s.id === 'src-moe-student-book')!;
  assert.equal(moeBook.totalPages, 127);
  assert.equal(moeBook.processedPages, 0);
  assert.equal(moeBook.status, 'awaiting_upload');

  const moeAssess = INITIAL_SOURCES.find((s) => s.id === 'src-moe-assessment-book')!;
  assert.equal(moeAssess.totalPages, 88);
  assert.equal(moeAssess.processedPages, 0);
  assert.equal(moeAssess.status, 'awaiting_upload');
  assert.ok(INITIAL_CONFLICTS.some((c) => c.id === 'cnf-u3l2-fill2-answer-key'));
});

test('exactly 168 original user-PDF questions are imported (14 per lesson: 5 MCQ, 3 TF, 3 Fill, 3 Essay)', () => {
  const originals = ALL_INITIAL_QUESTIONS.filter((q) => q.isOriginalUserPdf);
  assert.equal(originals.length, 168);

  const ids = ALL_INITIAL_QUESTIONS.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, 'No duplicate question IDs allowed');

  const lessons = INITIAL_CURRICULUM.units.flatMap((u) => u.lessons);
  for (const lesson of lessons) {
    const lOrig = originals.filter((q) => q.lessonId === lesson.id);
    assert.equal(lOrig.length, 14, `Lesson ${lesson.id} must have 14 original questions`);
    assert.equal(lOrig.filter((q) => q.type === 'mcq').length, 5, `${lesson.id} MCQ count`);
    assert.equal(lOrig.filter((q) => q.type === 'true_false').length, 3, `${lesson.id} TF count`);
    assert.equal(lOrig.filter((q) => q.type === 'fill_blank').length, 3, `${lesson.id} Fill count`);
    assert.equal(lOrig.filter((q) => q.type === 'essay').length, 3, `${lesson.id} Essay count`);
    for (const mcq of lOrig.filter((q) => q.type === 'mcq')) {
      assert.equal(mcq.options?.length, 4, `${mcq.id} must have 4 options`);
    }
  }
});

test('at least 10 genuinely additional questions exist per lesson (>= 120 total)', () => {
  const extras = ALL_INITIAL_QUESTIONS.filter((q) => !q.isOriginalUserPdf);
  assert.ok(extras.length >= 120, `Expected >= 120 extra questions, got ${extras.length}`);

  const lessons = INITIAL_CURRICULUM.units.flatMap((u) => u.lessons);
  for (const lesson of lessons) {
    const lExtra = extras.filter((q) => q.lessonId === lesson.id);
    assert.ok(lExtra.length >= 10, `Lesson ${lesson.id} needs >= 10 extra questions, got ${lExtra.length}`);
  }
});

test('exact PDF page 18 objective answer keys match every original MCQ and True/False question', () => {
  const expected: Record<string, { mcq: string[]; tf: boolean[] }> = {
    'u1-l1': { mcq: ['ب', 'ج', 'ب', 'ج', 'ج'], tf: [false, true, true] },
    'u1-l2': { mcq: ['ب', 'ج', 'أ', 'ب', 'ب'], tf: [true, false, false] },
    'u1-l3': { mcq: ['ب', 'ب', 'ب', 'ب', 'ب'], tf: [true, false, true] },
    'u1-l4': { mcq: ['ب', 'ب', 'ج', 'ج', 'ب'], tf: [true, false, true] },
    'u2-l1': { mcq: ['ب', 'ج', 'ب', 'ب', 'ب'], tf: [false, true, false] },
    'u2-l2': { mcq: ['ب', 'ب', 'أ', 'ب', 'ب'], tf: [false, true, false] },
    'u2-l3': { mcq: ['ب', 'ب', 'ج', 'ب', 'ب'], tf: [false, true, false] },
    'u2-l4': { mcq: ['ب', 'ب', 'ب', 'ب', 'أ'], tf: [false, true, false] },
    'u3-l1': { mcq: ['ب', 'ب', 'ب', 'ب', 'ب'], tf: [false, true, true] },
    'u3-l2': { mcq: ['ب', 'أ', 'ب', 'ب', 'ب'], tf: [false, true, false] },
    'u3-l3': { mcq: ['أ', 'أ', 'ب', 'ب', 'ب'], tf: [false, true, true] },
    'u3-l4': { mcq: ['أ', 'ج', 'ب', 'أ', 'ب'], tf: [false, true, true] },
  };

  for (const [lessonId, exp] of Object.entries(expected)) {
    const mcqs = ALL_INITIAL_QUESTIONS.filter((q) => q.isOriginalUserPdf && q.lessonId === lessonId && q.type === 'mcq').sort((a, b) => (a.orderInLesson ?? 0) - (b.orderInLesson ?? 0));
    const tfs = ALL_INITIAL_QUESTIONS.filter((q) => q.isOriginalUserPdf && q.lessonId === lessonId && q.type === 'true_false').sort((a, b) => (a.orderInLesson ?? 0) - (b.orderInLesson ?? 0));
    assert.deepEqual(mcqs.map((q) => q.correctAnswer), exp.mcq, `MCQ key mismatch in ${lessonId}`);
    assert.deepEqual(tfs.map((q) => q.correctAnswer), exp.tf, `TF key mismatch in ${lessonId}`);
  }
});

test('all 31 topics have structured textbook content, valid question links, and zero orphans', () => {
  const lessons = INITIAL_CURRICULUM.units.flatMap((u) => u.lessons);
  const topics = lessons.flatMap((l) => l.topics);
  assert.equal(topics.length, 31, `Expected 31 topics across 12 lessons, got ${topics.length}`);

  const topicIds = new Set(topics.map((t) => t.id));
  assert.equal(topicIds.size, topics.length, 'No duplicate topic IDs allowed');

  const lessonIds = new Set(lessons.map((l) => l.id));
  for (const t of topics) {
    assert.ok(lessonIds.has(t.lessonId), `Topic ${t.id} references unknown lesson ${t.lessonId}`);
    assert.ok(t.title.trim().length >= 3, `Topic ${t.id} must have title`);
    assert.ok(t.learningOutcome.trim().length >= 8, `Topic ${t.id} must have learningOutcome`);
    assert.ok((t.estimatedMinutes ?? 0) >= 1, `Topic ${t.id} must have estimatedMinutes`);
    assert.ok((t.intro ?? '').trim().length >= 20, `Topic ${t.id} must have textbook intro`);
    assert.ok(Array.isArray(t.sections) && t.sections.length >= 1, `Topic ${t.id} must have sections`);
    assert.ok(Array.isArray(t.keyFacts) && t.keyFacts.length >= 1, `Topic ${t.id} must have keyFacts`);

    const topicQuestions = ALL_INITIAL_QUESTIONS.filter((q) => q.topicId === t.id);
    assert.ok(topicQuestions.length >= 3, `Topic ${t.id} has only ${topicQuestions.length} questions (expected >= 3)`);
  }

  for (const q of ALL_INITIAL_QUESTIONS) {
    assert.ok(topicIds.has(q.topicId), `Question ${q.id} has orphan topicId ${q.topicId}`);
    assert.ok(lessonIds.has(q.lessonId), `Question ${q.id} has orphan lessonId ${q.lessonId}`);
    assert.ok(q.explanation.trim().length >= 8, `Question ${q.id} missing explanation`);
    assert.ok(q.correctAnswer !== undefined && q.correctAnswer !== null, `Question ${q.id} missing correctAnswer`);
  }
});
