import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ALL_SEMESTER_1_QUESTIONS, INITIAL_SEMESTERS } from './data';
import { CURRENT_SCHEMA_VERSION, DevJsonStorageAdapter, migrateStore } from './storage';
import {
  createInitialStore,
  hashPassword,
  isDemoModeEnabled,
  PersistentStore,
  verifyPassword,
} from './store';

test('scrypt password hashing verifies exact match and rejects wrong password', () => {
  const hash = hashPassword('strong-secret-123');
  assert.ok(hash.includes(':'));
  assert.equal(verifyPassword('strong-secret-123', hash), true);
  assert.equal(verifyPassword('wrong-password', hash), false);
});

test('migrateStore upgrades v1 store to current schema, strips legacy fields, adds sem2 without losing sem1', () => {
  const initial = createInitialStore();
  const v1Raw: Record<string, unknown> = {
    ...initial,
    schemaVersion: 1,
    topicStudyStates: undefined,
    learningEvents: [
      {
        id: 'ev-1',
        userId: 'demo-student-1',
        eventType: 'question_answered',
        payload: { questionId: 'orig-u1l1-mcq1' },
        forwardedToMada: false,
        createdAt: '2026-12-20T01:00:00Z',
      },
    ],
    sessions: [
      {
        tokenHash: 'expired-hash',
        userId: 'demo-student-1',
        role: 'student',
        createdAt: '2020-01-01T00:00:00Z',
        expiresAt: '2020-01-02T00:00:00Z',
      },
    ],
  };

  const migrated = migrateStore(v1Raw);
  assert.ok(migrated);
  assert.equal(migrated.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.ok(Array.isArray(migrated.topicStudyStates));
  assert.equal(migrated.questions.length, initial.questions.length);
  assert.equal(migrated.sessions.length, 0, 'Expired sessions must be pruned during migration');
  assert.equal(
    'forwardedToMada' in (migrated.learningEvents[0] as unknown as Record<string, unknown>),
    false,
    'Legacy external forwarding field must be stripped'
  );
  const handoff = migrated.sources.find((s) => s.id === 'src-handoff-guide');
  assert.ok(handoff);
  assert.equal(handoff.title.toLowerCase().includes('mada'), false);
});

test('migrateStore upgrades v2 sem1-only store to v3 preserving student progress and appending sem2', () => {
  const initial = createInitialStore();
  const sem1Units = INITIAL_SEMESTERS.find((s) => s.id === 'sem1')!.units;

  const v2Raw: Record<string, unknown> = {
    schemaVersion: 2,
    curriculum: {
      ...initial.curriculum,
      semesters: undefined,
      units: sem1Units.map((u) => ({
        ...u,
        semesterId: undefined,
        lessons: u.lessons.map((l) => ({
          ...l,
          semesterId: undefined,
          topics: l.topics.map((t) => ({ ...t, semesterId: undefined })),
        })),
      })),
    },
    sources: initial.sources
      .filter((s) => s.semesterId !== 'sem2')
      .map((s) => (s.id === 'src-moe-student-book' ? { ...s, processedPages: 0, status: 'awaiting_upload' } : s)),
    conflicts: initial.conflicts.filter((c) => c.semesterId !== 'sem2'),
    questions: ALL_SEMESTER_1_QUESTIONS.map((q) => ({ ...q, semesterId: undefined })),
    examTemplates: initial.examTemplates.filter((t) => t.semesterId === 'sem1'),
    users: initial.users,
    sessions: [],
    attempts: [
      {
        id: 'att-legacy-1',
        userId: 'demo-student-1',
        questionId: 'orig-u1l1-mcq1',
        lessonId: 'u1-l1',
        unitId: 'u1',
        topicId: 'u1-l1-t1',
        context: 'practice',
        studentAnswer: 'ب',
        isCorrect: true,
        hintUsed: false,
        explanationViewed: true,
        timeSpentSeconds: 12,
        attemptNumber: 1,
        createdAt: '2026-12-20T01:00:00Z',
      },
    ],
    practiceSessions: [],
    topicStudyStates: [
      {
        userId: 'demo-student-1',
        topicId: 'u1-l1-t1',
        lessonId: 'u1-l1',
        unitId: 'u1',
        startedAt: '2026-12-20T01:00:00Z',
        lastStudiedAt: '2026-12-20T01:02:00Z',
        contentCompletedAt: '2026-12-20T01:02:00Z',
      },
    ],
    bookmarks: [{ userId: 'demo-student-1', questionId: 'orig-u1l1-mcq1', createdAt: '2026-12-20T01:03:00Z' }],
    examAttempts: [],
    learningEvents: [],
    auditLogs: [],
    settingsByUser: {},
  };

  const migrated = migrateStore(v2Raw);
  assert.ok(migrated);
  assert.equal(migrated.schemaVersion, 3);
  assert.equal(migrated.curriculum.semesters.length, 2);
  assert.equal(migrated.curriculum.units.length, 6);
  assert.equal(migrated.questions.filter((q) => q.semesterId === 'sem1').length, 288);
  assert.ok(migrated.questions.filter((q) => q.semesterId === 'sem2').length > 0);
  // Existing student progress preserved intact
  assert.equal(migrated.attempts.length, 1);
  assert.equal(migrated.attempts[0].semesterId, 'sem1');
  assert.equal(migrated.topicStudyStates.length, 1);
  assert.equal(migrated.topicStudyStates[0].semesterId, 'sem1');
  assert.equal(migrated.bookmarks.length, 1);
  // Part 1 book updated to honest partially_processed status
  const p1 = migrated.sources.find((s) => s.id === 'src-moe-student-book')!;
  assert.equal(p1.status, 'partially_processed');
  assert.equal(p1.processedPages, 4);
  // Part 2 added
  assert.ok(migrated.sources.some((s) => s.id === 'src-moe-student-book-part2'));
  assert.ok(migrated.examTemplates.some((t) => t.config.examType === 'full_year'));
});

test('PersistentStore registers real student accounts, rejects duplicates, verifies login, and isolates sessions', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nh-store-test-'));
  const filePath = path.join(tmpDir, 'store.json');
  try {
    const adapter = new DevJsonStorageAdapter(filePath);
    const s = new PersistentStore(adapter);
    await s.init();

    const userA = s.createStudentUser({
      displayName: 'سلمى علي',
      email: 'salma@example.com',
      password: 'password123',
    });
    assert.equal(userA.email, 'salma@example.com');
    assert.equal('passwordHash' in userA, false, 'Public user profile must never expose passwordHash');

    assert.throws(
      () =>
        s.createStudentUser({
          displayName: 'مكرر',
          email: 'SALMA@example.com',
          password: 'password123',
        }),
      /EMAIL_EXISTS/
    );

    assert.equal(s.verifyStudentLogin('salma@example.com', 'wrongpass'), null);
    const verified = s.verifyStudentLogin('salma@example.com', 'password123');
    assert.equal(verified?.id, userA.id);

    const token = s.createSession(userA.id, 'student');
    assert.equal(s.resolveSession(token)?.id, userA.id);
    s.revokeSession(token);
    assert.equal(s.resolveSession(token), null);

    // Topic study state persists without marking mastery
    const st = s.markTopicContentCompleted(userA.id, 'u1-l1-t1', 'u1-l1', 'u1', 'sem1');
    assert.ok(st.contentCompletedAt);
    assert.equal(st.semesterId, 'sem1');
    await s.saveAsync();

    // Reload from disk and verify persistence
    const s2 = new PersistentStore(new DevJsonStorageAdapter(filePath));
    await s2.init();
    assert.equal(s2.findUserByEmail('salma@example.com')?.id, userA.id);
    assert.ok(s2.getTopicStudyState(userA.id, 'u1-l1-t1')?.contentCompletedAt);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('isDemoModeEnabled disables demo mode in production by default', () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevDemo = process.env.ENABLE_DEMO_MODE;
  try {
    delete process.env.ENABLE_DEMO_MODE;
    process.env.NODE_ENV = 'production';
    assert.equal(isDemoModeEnabled(), false);

    process.env.ENABLE_DEMO_MODE = 'true';
    assert.equal(isDemoModeEnabled(), true);

    process.env.ENABLE_DEMO_MODE = 'false';
    process.env.NODE_ENV = 'development';
    assert.equal(isDemoModeEnabled(), false);
  } finally {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = prevNodeEnv;
    if (prevDemo === undefined) delete process.env.ENABLE_DEMO_MODE;
    else process.env.ENABLE_DEMO_MODE = prevDemo;
  }
});
