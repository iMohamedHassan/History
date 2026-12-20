import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DevJsonStorageAdapter, CURRENT_SCHEMA_VERSION, migrateStore } from './storage';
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

test('migrateStore upgrades v1 store to v2, strips legacy fields, adds topicStudyStates, and preserves data', () => {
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
    const st = s.markTopicContentCompleted(userA.id, 'u1-l1-t1', 'u1-l1', 'u1');
    assert.ok(st.contentCompletedAt);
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
