import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_INITIAL_QUESTIONS,
  ALL_SEMESTER_1_QUESTIONS,
  ALL_SEMESTER_2_QUESTIONS,
  INITIAL_CONFLICTS,
  INITIAL_CURRICULUM,
  INITIAL_EXAM_TEMPLATES,
  INITIAL_SEMESTERS,
  INITIAL_SOURCES,
} from '../data';

test('curriculum defines 2 independent semesters (6 units, 24 lessons, 67 topics total)', () => {
  assert.equal(INITIAL_SEMESTERS.length, 2);
  const sem1 = INITIAL_SEMESTERS.find((s) => s.id === 'sem1')!;
  const sem2 = INITIAL_SEMESTERS.find((s) => s.id === 'sem2')!;
  assert.ok(sem1 && sem2);

  assert.equal(sem1.units.length, 3);
  assert.equal(sem1.units.flatMap((u) => u.lessons).length, 12);
  assert.equal(sem1.units.flatMap((u) => u.lessons.flatMap((l) => l.topics)).length, 31);

  assert.equal(sem2.units.length, 3);
  assert.deepEqual(sem2.units.map((u) => u.id), ['s2-u4', 's2-u5', 's2-u6']);
  assert.equal(sem2.units.flatMap((u) => u.lessons).length, 12);
  assert.equal(sem2.units.flatMap((u) => u.lessons.flatMap((l) => l.topics)).length, 36);

  assert.equal(INITIAL_CURRICULUM.units.length, 6);
  assert.equal(INITIAL_CURRICULUM.units.flatMap((u) => u.lessons).length, 24);
});

test('source manifest accounts for all 6 documents honestly with Part 2 111/114 and Part 1 4/127', () => {
  assert.equal(INITIAL_SOURCES.length, 6);

  const supp = INITIAL_SOURCES.find((s) => s.id === 'src-user-supplementary')!;
  assert.equal(supp.semesterId, 'sem1');
  assert.equal(supp.totalPages, 18);
  assert.equal(supp.processedPages, 18);
  assert.equal(supp.status, 'processed');

  const moeBook1 = INITIAL_SOURCES.find((s) => s.id === 'src-moe-student-book')!;
  assert.equal(moeBook1.semesterId, 'sem1');
  assert.equal(moeBook1.totalPages, 127);
  assert.equal(moeBook1.processedPages, 4);
  assert.equal(moeBook1.status, 'partially_processed');

  const moeAssess1 = INITIAL_SOURCES.find((s) => s.id === 'src-moe-assessment-book')!;
  assert.equal(moeAssess1.semesterId, 'sem1');
  assert.equal(moeAssess1.totalPages, 88);
  assert.equal(moeAssess1.processedPages, 85);
  assert.deepEqual(moeAssess1.excludedPages, [1, 2, 88]);
  assert.equal(moeAssess1.status, 'processed');
  assert.equal(moeAssess1.pages?.length, 88);

  const moeBook2 = INITIAL_SOURCES.find((s) => s.id === 'src-moe-student-book-part2')!;
  assert.equal(moeBook2.semesterId, 'sem2');
  assert.equal(moeBook2.totalPages, 114);
  assert.equal(moeBook2.processedPages, 111);
  assert.deepEqual(moeBook2.excludedPages, [1, 3, 114]);
  assert.equal(moeBook2.status, 'processed');
  assert.equal(moeBook2.pages?.length, 114);

  const moeAssess2 = INITIAL_SOURCES.find((s) => s.id === 'src-moe-assessment-book-part2')!;
  assert.equal(moeAssess2.semesterId, 'sem2');
  assert.equal(moeAssess2.status, 'awaiting_upload');

  // Honest conflict tracking across both semesters
  assert.ok(INITIAL_CONFLICTS.some((c) => c.id === 'cnf-u3l2-fill2-answer-key'));
  const resolvedAssessConflict = INITIAL_CONFLICTS.find((c) => c.id === 'cnf-missing-moe-assessment');
  assert.equal(resolvedAssessConflict?.status, 'resolved');
  assert.ok(INITIAL_CONFLICTS.some((c) => c.id === 'cnf-a1-typo-p50-year'));
  assert.ok(INITIAL_CONFLICTS.some((c) => c.id === 'cnf-a1-typo-p80-banner'));
  for (const cid of [
    'cnf-p2-ultimatum-date-p58',
    'cnf-p2-oslo-date-p76-77',
    'cnf-p2-gaza-2022-typo-p78',
    'cnf-p2-sharm-2005-typo-p82',
    'cnf-p2-nk-npt-date-p96',
    'cnf-missing-moe-assessment-part2',
  ]) {
    assert.ok(INITIAL_CONFLICTS.some((c) => c.id === cid), `Missing expected conflict ${cid}`);
  }
});

test('Semester 1 preserves 168 originals + 73 official Assessment Book Qs + 143 derived Qs (384 total)', () => {
  const sem1Originals = ALL_SEMESTER_1_QUESTIONS.filter((q) => q.isOriginalUserPdf);
  const sem1Assess = ALL_SEMESTER_1_QUESTIONS.filter((q) => q.sourceClassification === 'moe_assessment_book');
  const sem1Derived = ALL_SEMESTER_1_QUESTIONS.filter((q) => q.sourceClassification === 'derived_supplementary');
  assert.equal(sem1Originals.length, 168);
  assert.equal(sem1Assess.length, 73);
  assert.equal(sem1Derived.length, 143);
  assert.equal(ALL_SEMESTER_1_QUESTIONS.length, 384);
  assert.equal(ALL_SEMESTER_2_QUESTIONS.length, 76);
  assert.equal(ALL_INITIAL_QUESTIONS.length, 460);

  // Verify no fabricated printed answer key claim on Assessment Book items
  for (const q of sem1Assess) {
    assert.equal(q.sourceDocumentId, 'src-moe-assessment-book');
    assert.equal(q.isOfficialTextbookQuestion, true);
    assert.notEqual(q.answerProvenance, 'moe_printed_key', `${q.id} must not claim a printed answer key`);
    assert.ok(q.sourcePageRef.trim().length > 0, `${q.id} must cite printed page reference`);
    if (q.type === 'mcq') {
      assert.equal(q.options?.length, 4, `${q.id} MCQ must have 4 options`);
    }
  }

  const sem1Lessons = INITIAL_SEMESTERS.find((s) => s.id === 'sem1')!.units.flatMap((u) => u.lessons);
  for (const lesson of sem1Lessons) {
    const lOrig = sem1Originals.filter((q) => q.lessonId === lesson.id);
    assert.equal(lOrig.length, 14, `Lesson ${lesson.id} must have 14 original questions`);
    assert.equal(lOrig.filter((q) => q.type === 'mcq').length, 5, `${lesson.id} MCQ count`);
    assert.equal(lOrig.filter((q) => q.type === 'true_false').length, 3, `${lesson.id} TF count`);
    assert.equal(lOrig.filter((q) => q.type === 'fill_blank').length, 3, `${lesson.id} Fill count`);
    assert.equal(lOrig.filter((q) => q.type === 'essay').length, 3, `${lesson.id} Essay count`);
    for (const mcq of lOrig.filter((q) => q.type === 'mcq')) {
      assert.equal(mcq.options?.length, 4, `${mcq.id} must have 4 options`);
    }
    const lTotal = ALL_SEMESTER_1_QUESTIONS.filter((q) => q.lessonId === lesson.id);
    assert.ok(lTotal.length >= 25, `Lesson ${lesson.id} expected >= 25 questions, got ${lTotal.length}`);
    const lAssess = sem1Assess.filter((q) => q.lessonId === lesson.id);
    assert.ok(lAssess.length >= 5, `Lesson ${lesson.id} expected >= 5 official Assessment Book Qs, got ${lAssess.length}`);
  }

  // Verify Constitution 2014 (u1-l1-t2) has thorough multi-format coverage
  const constQs = ALL_SEMESTER_1_QUESTIONS.filter((q) => q.topicId === 'u1-l1-t2');
  assert.ok(constQs.length >= 12, `u1-l1-t2 expected >= 12 questions, got ${constQs.length}`);
  assert.ok(constQs.some((q) => q.type === 'mcq'));
  assert.ok(constQs.some((q) => q.type === 'true_false'));
  assert.ok(constQs.some((q) => q.type === 'fill_blank'));
  assert.ok(constQs.some((q) => q.type === 'short_answer'));
  assert.ok(constQs.some((q) => q.type === 'essay'));
});

test('exact PDF page 18 objective answer keys match every original Semester 1 MCQ and True/False question', () => {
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

test('Semester 2 has unique s2- IDs, exact Part 2 page citations, and zero collisions with Semester 1', () => {
  const allIds = ALL_INITIAL_QUESTIONS.map((q) => q.id);
  assert.equal(new Set(allIds).size, allIds.length, 'No duplicate question IDs across both semesters');

  const sem2Units = INITIAL_SEMESTERS.find((s) => s.id === 'sem2')!.units;
  const sem2Lessons = sem2Units.flatMap((u) => u.lessons);
  const sem2Topics = sem2Lessons.flatMap((l) => l.topics);

  const sem1Ids = new Set([
    ...INITIAL_SEMESTERS.find((s) => s.id === 'sem1')!.units.map((u) => u.id),
    ...INITIAL_SEMESTERS.find((s) => s.id === 'sem1')!.units.flatMap((u) => u.lessons.map((l) => l.id)),
    ...INITIAL_SEMESTERS.find((s) => s.id === 'sem1')!.units.flatMap((u) => u.lessons.flatMap((l) => l.topics.map((t) => t.id))),
  ]);

  for (const u of sem2Units) {
    assert.ok(u.id.startsWith('s2-'), `Sem 2 unit ${u.id} must use s2- prefix`);
    assert.equal(sem1Ids.has(u.id), false);
  }
  for (const l of sem2Lessons) {
    assert.ok(l.id.startsWith('s2-'), `Sem 2 lesson ${l.id} must use s2- prefix`);
    assert.equal(l.officialVerificationStatus, 'moe_verified');
    assert.equal(sem1Ids.has(l.id), false);
  }
  for (const t of sem2Topics) {
    assert.ok(t.id.startsWith('s2-'), `Sem 2 topic ${t.id} must use s2- prefix`);
    assert.ok(t.sourcePageRef.includes('الجزء الثاني'), `Sem 2 topic ${t.id} must cite Part 2`);
    assert.equal(sem1Ids.has(t.id), false);
    const topicQs = ALL_SEMESTER_2_QUESTIONS.filter((q) => q.topicId === t.id && q.type !== 'essay');
    assert.ok(topicQs.length >= 2, `Sem 2 topic ${t.id} has ${topicQs.length} objective Qs (expected >= 2)`);
    assert.ok(
      topicQs.some((q) => q.difficulty !== 'foundational'),
      `Sem 2 topic ${t.id} must have at least one non-foundational objective question for mastery`
    );
  }
  for (const q of ALL_SEMESTER_2_QUESTIONS) {
    assert.ok(q.id.startsWith('s2-'), `Sem 2 question ${q.id} must use s2- prefix`);
    assert.equal(q.semesterId, 'sem2');
    assert.equal(q.sourceDocumentId, 'src-moe-student-book-part2');
    assert.ok(q.sourcePageRef.includes('الجزء الثاني'), `Sem 2 question ${q.id} must cite Part 2`);
  }

  // Exam templates cover full year, sem1, and sem2
  assert.ok(INITIAL_EXAM_TEMPLATES.some((t) => t.config.examType === 'full_year'));
  assert.ok(INITIAL_EXAM_TEMPLATES.some((t) => t.semesterId === 'sem1' && t.config.examType === 'semester'));
  assert.ok(INITIAL_EXAM_TEMPLATES.some((t) => t.semesterId === 'sem2' && t.config.examType === 'semester'));
});

test('all 67 topics and all questions maintain strict semesterId hierarchy with zero orphans', () => {
  const unitMap = new Map(INITIAL_CURRICULUM.units.map((u) => [u.id, u]));
  const lessons = INITIAL_CURRICULUM.units.flatMap((u) => u.lessons);
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const topics = lessons.flatMap((l) => l.topics);
  const topicMap = new Map(topics.map((t) => [t.id, t]));

  assert.equal(topics.length, 67);
  assert.equal(topicMap.size, topics.length);

  for (const l of lessons) {
    const u = unitMap.get(l.unitId);
    assert.ok(u, `Lesson ${l.id} references unknown unit ${l.unitId}`);
    assert.equal(l.semesterId, u.semesterId, `Lesson ${l.id} semesterId mismatch`);
  }

  for (const t of topics) {
    const l = lessonMap.get(t.lessonId);
    assert.ok(l, `Topic ${t.id} references unknown lesson ${t.lessonId}`);
    assert.equal(t.semesterId, l.semesterId, `Topic ${t.id} semesterId mismatch`);
    assert.ok(t.title.trim().length >= 3);
    assert.ok(t.learningOutcome.trim().length >= 8);
    assert.ok((t.intro ?? '').trim().length >= 20);
    assert.ok(Array.isArray(t.sections) && t.sections.length >= 1);
    assert.ok(Array.isArray(t.keyFacts) && t.keyFacts.length >= 1);
  }

  for (const q of ALL_INITIAL_QUESTIONS) {
    const u = unitMap.get(q.unitId);
    const l = lessonMap.get(q.lessonId);
    const t = topicMap.get(q.topicId);
    assert.ok(u && l && t, `Question ${q.id} has orphan curriculum reference`);
    assert.equal(q.semesterId, u.semesterId);
    assert.equal(q.semesterId, l.semesterId);
    assert.equal(q.semesterId, t.semesterId);
    assert.ok(q.explanation.trim().length >= 8);
    assert.ok(q.correctAnswer !== undefined && q.correctAnswer !== null);
  }

  // Diagnostic print summary for exact verified reporting
  const s2Official = ALL_SEMESTER_2_QUESTIONS.filter((q) => q.isOfficialTextbookQuestion).length;
  const s2Derived = ALL_SEMESTER_2_QUESTIONS.filter((q) => !q.isOfficialTextbookQuestion).length;
  console.log(
    `[integrity] TOTAL=${ALL_INITIAL_QUESTIONS.length} SEM1=${ALL_SEMESTER_1_QUESTIONS.length} SEM2=${ALL_SEMESTER_2_QUESTIONS.length} (official=${s2Official}, derived=${s2Derived})`
  );
});
