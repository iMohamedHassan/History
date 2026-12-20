import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminAuditLog,
  Curriculum,
  ExamAttempt,
  ExamTemplate,
  LearningEvent,
  PracticeSession,
  Question,
  QuestionAttempt,
  SourceConflict,
  SourceDocument,
  UserProfile,
} from '../shared/types';
import {
  ALL_INITIAL_QUESTIONS,
  INITIAL_CONFLICTS,
  INITIAL_CURRICULUM,
  INITIAL_EXAM_TEMPLATES,
  INITIAL_SOURCES,
} from './data';

interface StoredUser extends UserProfile {
  passwordHash?: string; // scrypt salt:hash (never returned to client)
}

interface StoredSession {
  tokenHash: string;
  userId: string;
  role: 'student' | 'admin';
  createdAt: string;
  expiresAt: string;
}

export interface DataStoreSchema {
  schemaVersion: number;
  adminCredentialHash?: string; // One-time claimed admin password hash (overridden by ADMIN_PASSCODE env if set)
  users: StoredUser[];
  sessions: StoredSession[];
  curriculum: Curriculum;
  sources: SourceDocument[];
  conflicts: SourceConflict[];
  questions: Question[];
  attempts: QuestionAttempt[];
  practiceSessions: PracticeSession[];
  bookmarks: Array<{ userId: string; questionId: string; createdAt: string }>;
  examTemplates: ExamTemplate[];
  examAttempts: ExamAttempt[];
  learningEvents: LearningEvent[];
  auditLogs: AdminAuditLog[];
  settings: Record<string, { theme?: 'light' | 'dark'; fontScale?: number; highContrast?: boolean }>;
}

const DEFAULT_STORE_PATH = path.resolve(process.cwd(), process.env.DATA_STORE_PATH || 'data/store.json');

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

function createInitialStore(): DataStoreSchema {
  const now = new Date().toISOString();
  const demoStudent: StoredUser = {
    id: 'demo-student-1',
    displayName: 'طالب تجريبي (وضع مستقل)',
    role: 'student',
    isDemo: true,
    grade: 'الصف الثاني الثانوي',
    semester: 'الفصل الدراسي الأول',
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
    schemaVersion: 1,
    users: [demoStudent, adminUser],
    sessions: [],
    curriculum: structuredClone(INITIAL_CURRICULUM),
    sources: structuredClone(INITIAL_SOURCES),
    conflicts: structuredClone(INITIAL_CONFLICTS),
    questions: structuredClone(ALL_INITIAL_QUESTIONS),
    attempts: [],
    practiceSessions: [],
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
        entityId: 'src-user-supplementary',
        summary: 'استيراد 18/18 صفحة من الملف التكميلي المرفق واستخراج 168 سؤالاً أصلياً حرفياً + 120 سؤالاً إضافياً مدققاً. كتاب الطالب (127 ص) وكتاب التقييمات (88 ص) بانتظار الرفع.',
        createdAt: now,
      },
    ],
    settings: {},
  };
}

class PersistentStore {
  private filePath: string;
  private data: DataStoreSchema;

  constructor(filePath: string = DEFAULT_STORE_PATH) {
    this.filePath = filePath;
    this.data = this.load();
  }

  private load(): DataStoreSchema {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf-8');
        const parsed = JSON.parse(raw) as DataStoreSchema;
        if (parsed && parsed.curriculum && Array.isArray(parsed.questions)) {
          // Prune expired sessions on boot
          const now = Date.now();
          parsed.sessions = (parsed.sessions ?? []).filter((s) => new Date(s.expiresAt).getTime() > now);
          return parsed;
        }
      }
    } catch (err) {
      console.warn('Could not load store.json, recreating initial seed:', err instanceof Error ? err.message : err);
    }
    const fresh = createInitialStore();
    this.persist(fresh);
    return fresh;
  }

  private persist(target: DataStoreSchema = this.data): void {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${this.filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(target, null, 2), 'utf-8');
    fs.renameSync(tmp, this.filePath);
  }

  get state(): DataStoreSchema {
    return this.data;
  }

  save(): void {
    this.persist(this.data);
  }

  // Session management (server-verified tokens; client keeps in memory only)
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
    // Keep session store tidy
    if (this.data.sessions.length > 200) {
      this.data.sessions = this.data.sessions.slice(-150);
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
    const { passwordHash: _, ...publicUser } = user;
    return publicUser;
  }

  revokeSession(rawToken: string | undefined): void {
    if (!rawToken) return;
    const hashed = hashToken(rawToken);
    this.data.sessions = this.data.sessions.filter((s) => s.tokenHash !== hashed);
    this.save();
  }

  // Admin auth status (process.env.ADMIN_PASSCODE always overrides claimed hash)
  isAdminEnvConfigured(): boolean {
    return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length >= 4);
  }

  isAdminClaimed(): boolean {
    return this.isAdminEnvConfigured() || Boolean(this.data.adminCredentialHash);
  }

  verifyAdminPasscode(passcode: string): boolean {
    const envCode = process.env.ADMIN_PASSCODE?.trim();
    if (envCode && envCode.length >= 4) {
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
    if (this.isAdminClaimed()) return false;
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
