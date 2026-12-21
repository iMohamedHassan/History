import fs from 'node:fs';
import path from 'node:path';
import pg from 'pg';
import type {
  AdminAuditLog,
  Curriculum,
  ExamAttempt,
  ExamTemplate,
  LearningActivityEvent,
  PracticeSession,
  Question,
  QuestionAttempt,
  SourceConflict,
  SourceDocument,
  TopicStudyStateRecord,
  UserProfile,
} from '../shared/types';
import {
  ALL_SEMESTER_1_QUESTIONS,
  ALL_SEMESTER_2_QUESTIONS,
  INITIAL_CONFLICTS,
  INITIAL_EXAM_TEMPLATES,
  INITIAL_SEMESTERS,
  INITIAL_SOURCES,
} from './data';
import { enrichCurriculumWithTopicContent } from './data/topicContent';

const { Pool } = pg;

export type StorageMode = 'postgres' | 'dev_json' | 'ephemeral_warning';

export interface StoredUser extends UserProfile {
  passwordHash?: string; // scrypt salt:hash (never returned to client)
}

export interface StoredSession {
  tokenHash: string;
  userId: string;
  role: 'student' | 'admin';
  createdAt: string;
  expiresAt: string;
}

export interface DataStoreSchema {
  schemaVersion: number;
  adminCredentialHash?: string;
  users: StoredUser[];
  sessions: StoredSession[];
  curriculum: Curriculum;
  sources: SourceDocument[];
  conflicts: SourceConflict[];
  questions: Question[];
  attempts: QuestionAttempt[];
  practiceSessions: PracticeSession[];
  topicStudyStates: TopicStudyStateRecord[];
  bookmarks: Array<{ userId: string; questionId: string; createdAt: string }>;
  examTemplates: ExamTemplate[];
  examAttempts: ExamAttempt[];
  learningEvents: LearningActivityEvent[];
  auditLogs: AdminAuditLog[];
  settings: Record<string, { theme?: 'light' | 'dark'; fontScale?: number; highContrast?: boolean }>;
}

export const CURRENT_SCHEMA_VERSION = 4;

export function migrateStore(raw: Record<string, unknown>): DataStoreSchema | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<DataStoreSchema> & { schemaVersion?: number; learningEvents?: Array<Record<string, unknown>> };
  if (!parsed.curriculum || !Array.isArray(parsed.questions)) return null;

  const now = Date.now();
  const validSessions = (parsed.sessions ?? []).filter(
    (s) => s && typeof s.expiresAt === 'string' && new Date(s.expiresAt).getTime() > now
  );

  // Clean legacy learning event fields
  const cleanedEvents: LearningActivityEvent[] = (parsed.learningEvents ?? []).map((ev) => ({
    id: String(ev.id ?? ''),
    userId: String(ev.userId ?? ''),
    eventType: String(ev.eventType ?? 'question_answered') as LearningActivityEvent['eventType'],
    payload: (ev.payload && typeof ev.payload === 'object' ? ev.payload : {}) as Record<string, unknown>,
    createdAt: String(ev.createdAt ?? new Date().toISOString()),
  }));

  // Ensure every existing source has semesterId and append missing official Part 2 sources without overwriting edits
  const existingSources: SourceDocument[] = (parsed.sources ?? []).map((s) => {
    if (s.id === 'src-handoff-guide') {
      return {
        ...s,
        semesterId: s.semesterId ?? 'all',
        title: 'دليل المواصفات وهيكل المنهج المرجعي (25 صفحة)',
      };
    }
    const seedSrc = INITIAL_SOURCES.find((init) => init.id === s.id);
    if (s.id === 'src-moe-student-book' && s.processedPages === 0 && seedSrc) {
      return structuredClone(seedSrc);
    }
    if (s.id === 'src-moe-assessment-book' && s.processedPages === 0 && seedSrc) {
      return structuredClone(seedSrc);
    }
    return {
      ...s,
      semesterId: s.semesterId ?? (seedSrc?.semesterId ?? 'sem1'),
    };
  });
  const sourceIdSet = new Set(existingSources.map((s) => s.id));
  for (const seedSrc of INITIAL_SOURCES) {
    if (!sourceIdSet.has(seedSrc.id)) {
      existingSources.push(structuredClone(seedSrc));
    }
  }

  // Ensure every topic has structured textbook content if migrating from v1
  let curriculum = parsed.curriculum;
  const hasRichContent = curriculum.units.some((u) =>
    u.lessons.some((l) => l.topics.some((t) => Array.isArray(t.sections) && t.sections.length > 0))
  );
  if (!hasRichContent) {
    curriculum = enrichCurriculumWithTopicContent(curriculum);
  }

  // Tag existing units/lessons/topics without overwriting Semester 1 records
  const taggedExistingUnits = curriculum.units.map((u) => {
    const semId = u.semesterId ?? (u.id.startsWith('s2-') ? 'sem2' : 'sem1');
    return {
      ...u,
      semesterId: semId,
      lessons: u.lessons.map((l) => ({
        ...l,
        semesterId: l.semesterId ?? semId,
        topics: l.topics.map((t) => ({
          ...t,
          semesterId: t.semesterId ?? semId,
        })),
      })),
    };
  });

  const existingUnitIds = new Set(taggedExistingUnits.map((u) => u.id));
  const sem2Seed = INITIAL_SEMESTERS.find((s) => s.id === 'sem2');
  const mergedUnits = [...taggedExistingUnits];
  if (sem2Seed) {
    for (const u of sem2Seed.units) {
      if (!existingUnitIds.has(u.id)) {
        mergedUnits.push(structuredClone(u));
      }
    }
  }

  const sem1Seed = INITIAL_SEMESTERS.find((s) => s.id === 'sem1')!;
  const sem1Units = mergedUnits.filter((u) => u.semesterId === 'sem1');
  const sem2Units = mergedUnits.filter((u) => u.semesterId === 'sem2');
  const rebuiltSemesters = [
    {
      ...structuredClone(sem1Seed),
      ...(Array.isArray(curriculum.semesters) ? curriculum.semesters.find((s) => s.id === 'sem1') : {}),
      units: sem1Units,
    },
    ...(sem2Seed
      ? [
          {
            ...structuredClone(sem2Seed),
            ...(Array.isArray(curriculum.semesters) ? curriculum.semesters.find((s) => s.id === 'sem2') : {}),
            units: sem2Units,
          },
        ]
      : []),
  ];

  curriculum = {
    ...curriculum,
    semester: 'الفصلان الدراسيان الأول والثاني',
    title: 'التاريخ الوطني — الصف الثاني الثانوي (العام الدراسي الكامل 2026–2027)',
    semesters: rebuiltSemesters,
    units: mergedUnits,
  };

  // Preserve ALL existing Semester 1 questions and tag missing semesterId; append missing Semester 2 questions
  const unitSemMap = new Map<string, 'sem1' | 'sem2'>();
  for (const u of mergedUnits) unitSemMap.set(u.id, u.semesterId);

  const mergedQuestions: Question[] = parsed.questions.map((q) => ({
    ...q,
    semesterId: q.semesterId ?? unitSemMap.get(q.unitId) ?? (q.unitId.startsWith('s2-') ? 'sem2' : 'sem1'),
  }));
  const existingQIds = new Set(mergedQuestions.map((q) => q.id));
  for (const q of [...ALL_SEMESTER_1_QUESTIONS, ...ALL_SEMESTER_2_QUESTIONS]) {
    if (!existingQIds.has(q.id)) {
      mergedQuestions.push(structuredClone(q));
      existingQIds.add(q.id);
    }
  }

  // Merge missing conflicts & exam templates without overwriting existing ones
  const existingConflicts: SourceConflict[] = (parsed.conflicts ?? []).map((c) => {
    if (c.id === 'cnf-missing-moe-assessment' && c.status === 'deferred_until_moe_upload') {
      const resolvedSeed = INITIAL_CONFLICTS.find((init) => init.id === c.id);
      if (resolvedSeed) return structuredClone(resolvedSeed);
    }
    return {
      ...c,
      semesterId: c.semesterId ?? (c.lessonId?.startsWith('s2-') ? 'sem2' : 'sem1'),
    };
  });
  const conflictIdSet = new Set(existingConflicts.map((c) => c.id));
  for (const seedC of INITIAL_CONFLICTS) {
    if (!conflictIdSet.has(seedC.id)) {
      existingConflicts.push(structuredClone(seedC));
    }
  }

  const existingTemplates: ExamTemplate[] = (parsed.examTemplates ?? []).map((t) => ({
    ...t,
    semesterId: t.semesterId ?? (t.config.examType === 'full_year' ? 'all' : t.config.semesterId ?? 'sem1'),
  }));
  const templateIdSet = new Set(existingTemplates.map((t) => t.id));
  for (const seedTpl of INITIAL_EXAM_TEMPLATES) {
    if (!templateIdSet.has(seedTpl.id)) {
      existingTemplates.push(structuredClone(seedTpl));
    }
  }

  // Tag existing attempts, study states, sessions, and exams with semesterId
  const attempts: QuestionAttempt[] = (parsed.attempts ?? []).map((a) => ({
    ...a,
    semesterId: a.semesterId ?? unitSemMap.get(a.unitId) ?? 'sem1',
  }));
  const topicStudyStates: TopicStudyStateRecord[] = (Array.isArray(parsed.topicStudyStates) ? parsed.topicStudyStates : []).map((s) => ({
    ...s,
    semesterId: s.semesterId ?? unitSemMap.get(s.unitId) ?? 'sem1',
  }));
  const practiceSessions: PracticeSession[] = (parsed.practiceSessions ?? []).map((ps) => ({
    ...ps,
    semesterId: ps.semesterId ?? (ps.unitId ? unitSemMap.get(ps.unitId) : undefined) ?? 'sem1',
  }));
  const examAttempts: ExamAttempt[] = (parsed.examAttempts ?? []).map((ea) => ({
    ...ea,
    semesterId:
      ea.semesterId ??
      (ea.examType === 'full_year'
        ? 'all'
        : ea.config?.semesterId ?? (ea.config?.unitIds?.[0] ? unitSemMap.get(ea.config.unitIds[0]) : 'sem1')),
  }));

  // Upgrade demo student neutral display name
  const users: StoredUser[] = (parsed.users ?? []).map((u) =>
    u.id === 'demo-student-1' && u.displayName.includes('مدى')
      ? { ...u, displayName: 'طالب تجريبي (وضع محلي)' }
      : u
  );

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    adminCredentialHash: parsed.adminCredentialHash,
    users,
    sessions: validSessions,
    curriculum,
    sources: existingSources,
    conflicts: existingConflicts,
    questions: mergedQuestions,
    attempts,
    practiceSessions,
    topicStudyStates,
    bookmarks: parsed.bookmarks ?? [],
    examTemplates: existingTemplates,
    examAttempts,
    learningEvents: cleanedEvents,
    auditLogs: parsed.auditLogs ?? [],
    settings: parsed.settings ?? {},
  };
}

export interface StorageAdapter {
  readonly mode: StorageMode;
  load(): Promise<DataStoreSchema | null>;
  save(state: DataStoreSchema): Promise<void>;
}

/**
 * Isolated development-only JSON file adapter.
 * Uses atomic write-then-rename. Never presented as durable production storage.
 */
export class DevJsonStorageAdapter implements StorageAdapter {
  readonly mode: StorageMode;
  private filePath: string;

  constructor(filePath: string, isProductionWarning = false) {
    this.filePath = filePath;
    this.mode = isProductionWarning ? 'ephemeral_warning' : 'dev_json';
  }

  async load(): Promise<DataStoreSchema | null> {
    try {
      if (!fs.existsSync(this.filePath)) return null;
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      return migrateStore(parsed);
    } catch (err) {
      console.warn('Could not load dev store JSON:', err instanceof Error ? err.message : err);
      return null;
    }
  }

  async save(state: DataStoreSchema): Promise<void> {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(state, null, 2), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }
}

/**
 * Durable PostgreSQL storage adapter using parameterized queries.
 * Activated whenever DATABASE_URL is configured.
 *
 * Schema:
 *   app_store_state (id TEXT PRIMARY KEY, schema_version INTEGER, payload JSONB, updated_at TIMESTAMPTZ)
 */
export class PostgresStorageAdapter implements StorageAdapter {
  readonly mode: StorageMode = 'postgres';
  private pool: pg.Pool;
  private writeQueue: Promise<void> = Promise.resolve();
  private initialized = false;

  constructor(connectionString: string) {
    this.pool = new Pool({
      connectionString,
      max: 5,
      idleTimeoutMillis: 30_000,
    });
  }

  private async ensureSchema(): Promise<void> {
    if (this.initialized) return;
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS app_store_state (
        id TEXT PRIMARY KEY,
        schema_version INTEGER NOT NULL,
        payload JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    this.initialized = true;
  }

  async load(): Promise<DataStoreSchema | null> {
    await this.ensureSchema();
    const res = await this.pool.query('SELECT payload FROM app_store_state WHERE id = $1 LIMIT 1', ['primary']);
    if (res.rows.length === 0) return null;
    const raw = res.rows[0].payload;
    if (!raw || typeof raw !== 'object') return null;
    return migrateStore(raw as Record<string, unknown>);
  }

  async save(state: DataStoreSchema): Promise<void> {
    await this.ensureSchema();
    const snapshot = JSON.stringify(state);
    this.writeQueue = this.writeQueue.then(async () => {
      await this.pool.query(
        `INSERT INTO app_store_state (id, schema_version, payload, updated_at)
         VALUES ($1, $2, $3::jsonb, NOW())
         ON CONFLICT (id) DO UPDATE
         SET schema_version = EXCLUDED.schema_version,
             payload = EXCLUDED.payload,
             updated_at = NOW();`,
        ['primary', state.schemaVersion, snapshot]
      );
    });
    return this.writeQueue;
  }
}

export function createStorageAdapter(): StorageAdapter {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (dbUrl) {
    return new PostgresStorageAdapter(dbUrl);
  }

  const isProd = process.env.NODE_ENV === 'production';
  const allowEphemeral = process.env.ALLOW_EPHEMERAL_DEV_STORAGE === 'true';
  const filePath = path.resolve(process.cwd(), process.env.DATA_STORE_PATH || 'data/store.json');

  if (isProd && !allowEphemeral) {
    console.warn(
      '[STORAGE WARNING] DATABASE_URL is not configured in production mode. ' +
        'Set DATABASE_URL to a PostgreSQL instance for durable persistence. ' +
        'Operating in ephemeral_warning mode.'
    );
    return new DevJsonStorageAdapter(filePath, true);
  }

  return new DevJsonStorageAdapter(filePath, false);
}
