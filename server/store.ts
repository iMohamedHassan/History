import crypto from 'node:crypto';
import type {
  AdminAuditLog,
  TopicStudyStateRecord,
  UserProfile,
} from '../shared/types';
import {
  ALL_INITIAL_QUESTIONS,
  INITIAL_CONFLICTS,
  INITIAL_CURRICULUM,
  INITIAL_EXAM_TEMPLATES,
  INITIAL_SOURCES,
} from './data';
import {
  CURRENT_SCHEMA_VERSION,
  createStorageAdapter,
  type DataStoreSchema,
  type StorageAdapter,
  type StorageMode,
  type StoredUser,
} from './storage';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, key] = storedHash.split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isDemoModeEnabled(): boolean {
  if (process.env.ENABLE_DEMO_MODE === 'true') return true;
  if (process.env.ENABLE_DEMO_MODE === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

export function createInitialStore(): DataStoreSchema {
  const now = new Date().toISOString();
  const demoStudent: StoredUser = {
    id: 'demo-student-1',
    displayName: 'طالب تجريبي (وضع محلي)',
    role: 'student',
    isDemo: true,
    grade: 'الصف الثاني الثانوي',
    semester: 'الفصلان الدراسيان الأول والثاني',
    createdAt: now,
  };
  const adminUser: StoredUser = {
    id: 'admin-1',
    displayName: 'مدير المحتوى والمناهج',
    role: 'admin',
    isDemo: false,
    grade: 'الإدارة',
    semester: 'الكل',
    createdAt: now,
  };

  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    users: [demoStudent, adminUser],
    sessions: [],
    curriculum: structuredClone(INITIAL_CURRICULUM),
    sources: structuredClone(INITIAL_SOURCES),
    conflicts: structuredClone(INITIAL_CONFLICTS),
    questions: structuredClone(ALL_INITIAL_QUESTIONS),
    attempts: [],
    practiceSessions: [],
    topicStudyStates: [],
    bookmarks: [],
    examTemplates: structuredClone(INITIAL_EXAM_TEMPLATES),
    examAttempts: [],
    learningEvents: [],
    auditLogs: [
      {
        id: 'audit-init-import',
        actorId: 'system',
        actorName: 'نظام الاستيراد الأولي',
        action: 'SOURCE_INITIAL_IMPORT',
        entityType: 'SourceDocument',
        entityId: 'src-moe-student-book-part2',
        summary:
          'تم حفظ الفصل الدراسي الأول كاملاً (3 وحدات، 12 درساً، 31 موضوعاً، 168 سؤالاً أصلياً + 120 إضافياً) وإضافة الفصل الدراسي الثاني من كتاب الطالب الرسمي الجزء الثاني (111/114 صفحة معالجة + 3 مستبعدة، 3 وحدات، 12 درساً، 36 موضوعاً).',
        createdAt: now,
      },
    ],
    settings: {},
  };
}

function toPublicUser(user: StoredUser): UserProfile {
  const { passwordHash: _, ...publicUser } = user;
  return publicUser;
}

export class PersistentStore {
  private adapter: StorageAdapter;
  private data: DataStoreSchema;
  private ready = false;

  constructor(adapter: StorageAdapter = createStorageAdapter()) {
    this.adapter = adapter;
    this.data = createInitialStore();
  }

  get storageMode(): StorageMode {
    return this.adapter.mode;
  }

  get state(): DataStoreSchema {
    return this.data;
  }

  async init(): Promise<void> {
    if (this.ready) return;
    const loaded = await this.adapter.load();
    if (loaded) {
      this.data = loaded;
    } else {
      this.data = createInitialStore();
      await this.adapter.save(this.data);
    }
    this.ready = true;
  }

  save(): void {
    // Persist asynchronously via the adapter's serialized write queue
    this.adapter.save(this.data).catch((err) => {
      console.error('Failed to persist store state:', err instanceof Error ? err.message : err);
    });
  }

  async saveAsync(): Promise<void> {
    await this.adapter.save(this.data);
  }

  // Real student account management
  findUserByEmail(email: string): StoredUser | undefined {
    const normalized = email.trim().toLowerCase();
    return this.data.users.find((u) => u.email?.toLowerCase() === normalized);
  }

  createStudentUser(input: { displayName: string; email: string; password: string }): UserProfile {
    const email = input.email.trim().toLowerCase();
    const displayName = input.displayName.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error('INVALID_EMAIL');
    }
    if (displayName.length < 2) {
      throw new Error('INVALID_NAME');
    }
    if (input.password.length < 6) {
      throw new Error('WEAK_PASSWORD');
    }
    if (this.findUserByEmail(email)) {
      throw new Error('EMAIL_EXISTS');
    }

    const user: StoredUser = {
      id: `stu-${crypto.randomUUID().slice(0, 12)}`,
      email,
      displayName,
      role: 'student',
      isDemo: false,
      grade: 'الصف الثاني الثانوي',
      semester: 'الفصل الدراسي الأول',
      passwordHash: hashPassword(input.password),
      createdAt: new Date().toISOString(),
    };
    this.data.users.push(user);
    this.save();
    return toPublicUser(user);
  }

  verifyStudentLogin(email: string, password: string): UserProfile | null {
    const user = this.findUserByEmail(email);
    if (!user || user.role !== 'student' || !user.passwordHash) return null;
    if (!verifyPassword(password, user.passwordHash)) return null;
    return toPublicUser(user);
  }

  // Topic study state (reading progress strictly separated from mastery)
  getTopicStudyState(userId: string, topicId: string): TopicStudyStateRecord | undefined {
    return this.data.topicStudyStates.find((s) => s.userId === userId && s.topicId === topicId);
  }

  markTopicStudying(
    userId: string,
    topicId: string,
    lessonId: string,
    unitId: string,
    semesterId?: 'sem1' | 'sem2'
  ): TopicStudyStateRecord {
    const now = new Date().toISOString();
    const resolvedSem = semesterId ?? (unitId.startsWith('s2-') ? 'sem2' : 'sem1');
    let rec = this.data.topicStudyStates.find((s) => s.userId === userId && s.topicId === topicId);
    if (!rec) {
      rec = {
        userId,
        semesterId: resolvedSem,
        topicId,
        lessonId,
        unitId,
        startedAt: now,
        lastStudiedAt: now,
        contentCompletedAt: null,
      };
      this.data.topicStudyStates.push(rec);
    } else {
      rec.semesterId = rec.semesterId ?? resolvedSem;
      rec.lastStudiedAt = now;
    }
    this.save();
    return rec;
  }

  markTopicContentCompleted(
    userId: string,
    topicId: string,
    lessonId: string,
    unitId: string,
    semesterId?: 'sem1' | 'sem2'
  ): TopicStudyStateRecord {
    const now = new Date().toISOString();
    const resolvedSem = semesterId ?? (unitId.startsWith('s2-') ? 'sem2' : 'sem1');
    let rec = this.data.topicStudyStates.find((s) => s.userId === userId && s.topicId === topicId);
    if (!rec) {
      rec = {
        userId,
        semesterId: resolvedSem,
        topicId,
        lessonId,
        unitId,
        startedAt: now,
        lastStudiedAt: now,
        contentCompletedAt: now,
      };
      this.data.topicStudyStates.push(rec);
    } else {
      rec.semesterId = rec.semesterId ?? resolvedSem;
      rec.lastStudiedAt = now;
      if (!rec.contentCompletedAt) {
        rec.contentCompletedAt = now;
      }
    }
    this.save();
    return rec;
  }

  // Session management (server-verified tokens hashed with SHA-256)
  createSession(userId: string, role: 'student' | 'admin', ttlHours = 24): string {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    this.data.sessions.push({
      tokenHash: hashToken(rawToken),
      userId,
      role,
      createdAt: new Date(now).toISOString(),
      expiresAt: new Date(now + ttlHours * 3600 * 1000).toISOString(),
    });
    if (this.data.sessions.length > 300) {
      this.data.sessions = this.data.sessions.slice(-200);
    }
    this.save();
    return rawToken;
  }

  resolveSession(rawToken: string | undefined): UserProfile | null {
    if (!rawToken) return null;
    const hashed = hashToken(rawToken);
    const session = this.data.sessions.find((s) => s.tokenHash === hashed);
    if (!session) return null;
    if (new Date(session.expiresAt).getTime() <= Date.now()) {
      this.data.sessions = this.data.sessions.filter((s) => s.tokenHash !== hashed);
      this.save();
      return null;
    }
    const user = this.data.users.find((u) => u.id === session.userId);
    if (!user) return null;
    return toPublicUser(user);
  }

  revokeSession(rawToken: string | undefined): void {
    if (!rawToken) return;
    const hashed = hashToken(rawToken);
    this.data.sessions = this.data.sessions.filter((s) => s.tokenHash !== hashed);
    this.save();
  }

  // Admin auth status
  isAdminEnvConfigured(): boolean {
    return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length >= 6);
  }

  isAdminClaimed(): boolean {
    return this.isAdminEnvConfigured() || Boolean(this.data.adminCredentialHash);
  }

  isAdminBootstrapAllowed(): boolean {
    if (this.isAdminClaimed()) return false;
    if (process.env.NODE_ENV === 'production') {
      return process.env.ALLOW_ADMIN_BOOTSTRAP === 'true';
    }
    return true;
  }

  verifyAdminPasscode(passcode: string): boolean {
    const envCode = process.env.ADMIN_PASSCODE?.trim();
    if (envCode && envCode.length >= 6) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envCode);
      if (a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    }
    if (this.data.adminCredentialHash) {
      return verifyPassword(passcode, this.data.adminCredentialHash);
    }
    return false;
  }

  claimAdminPasscode(passcode: string): boolean {
    if (!this.isAdminBootstrapAllowed()) return false;
    this.data.adminCredentialHash = hashPassword(passcode);
    this.logAudit({
      actorId: 'admin-1',
      actorName: 'مدير المحتوى والمناهج',
      action: 'ADMIN_PASSWORD_CLAIMED',
      entityType: 'AdminAuth',
      entityId: 'admin-1',
      summary: 'تم تعيين كلمة مرور الإدارة لمرة واحدة وحفظها مشفرة على الخادم.',
    });
    this.save();
    return true;
  }

  logAudit(entry: Omit<AdminAuditLog, 'id' | 'createdAt'>): void {
    this.data.auditLogs.unshift({
      ...entry,
      id: `aud-${crypto.randomUUID().slice(0, 8)}`,
      createdAt: new Date().toISOString(),
    });
    if (this.data.auditLogs.length > 500) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 500);
    }
  }
}

export const store = new PersistentStore();
