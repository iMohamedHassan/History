import { CheckCircle2, Download, ExternalLink, Lock, LogOut, Sparkles, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AdminAuditLog, LearningEvent, Question, SourceConflict } from '../../shared/types';
import { api, getAdminToken, type AdminOverviewResponse, type EnrichedCurriculum } from '../lib/api';
import {
  formatDateAr,
  QUESTION_TYPE_LABELS,
  SOURCE_CLASSIFICATION_LABELS,
  VERIFICATION_LABELS,
} from '../lib/labels';

interface AdminViewProps {
  curriculum: EnrichedCurriculum;
}

type AdminTab = 'sources' | 'questions' | 'review' | 'audit';

export function AdminView({ curriculum }: AdminViewProps) {
  const [authChecked, setAuthChecked] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [isAuthed, setIsAuthed] = useState(Boolean(getAdminToken()));
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('sources');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [adminQuestions, setAdminQuestions] = useState<Question[]>([]);
  const [reviewQueue, setReviewQueue] = useState<Question[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [events, setEvents] = useState<LearningEvent[]>([]);
  const [qFilter, setQFilter] = useState<'all' | 'original' | 'needs_review'>('all');
  const [importJson, setImportJson] = useState('');
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const [draftLessonId, setDraftLessonId] = useState('u1-l1');
  const [draftMsg, setDraftMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .adminStatus()
      .then((s) => {
        setClaimed(s.claimed);
        setEnvConfigured(s.envConfigured);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const loadAdminData = async () => {
    try {
      const [ov, qs, rq, logs, evs] = await Promise.all([
        api.adminOverview(),
        api.adminQuestions({
          source: qFilter === 'original' ? 'original' : undefined,
          status: qFilter === 'needs_review' ? 'needs_review' : undefined,
        }),
        api.adminQuestions({ status: 'review_queue' }),
        api.adminAuditLogs(),
        api.adminLearningEvents(),
      ]);
      setOverview(ov);
      setAdminQuestions(qs.questions);
      setReviewQueue(rq.questions);
      setAuditLogs(logs.logs);
      setEvents(evs.events);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'انتهت جلسة الإدارة، سجّل الدخول مجدداً.');
      setIsAuthed(false);
    }
  };

  useEffect(() => {
    if (isAuthed) {
      loadAdminData();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthed, qFilter]);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError(null);
    try {
      if (claimed) {
        await api.adminLogin(passcode);
      } else {
        await api.adminClaim(passcode);
        setClaimed(true);
      }
      setPasscode('');
      setIsAuthed(true);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'تعذر التحقق من كلمة مرور الإدارة.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await api.adminLogout();
    setIsAuthed(false);
    setOverview(null);
  };

  const handleConflictStatus = async (c: SourceConflict, status: SourceConflict['status']) => {
    await api.adminUpdateConflict(c.id, { status });
    await loadAdminData();
  };

  const handlePublishReviewItem = async (id: string, status: 'published' | 'archived') => {
    await api.adminUpdateQuestion(id, {
      publicationStatus: status,
      verificationStatus: status === 'published' ? 'verified' : 'rejected',
    });
    await loadAdminData();
  };

  const handleBulkImport = async () => {
    setImportMsg(null);
    try {
      const parsed = JSON.parse(importJson);
      const arr = Array.isArray(parsed) ? parsed : parsed.questions;
      const res = await api.adminImportQuestions(arr);
      setImportMsg(`تم استيراد ${res.addedCount} سؤالاً إلى قائمة المراجعة (${res.errors.length} أخطاء تحقق).`);
      setImportJson('');
      await loadAdminData();
    } catch (err) {
      setImportMsg(err instanceof Error ? err.message : 'تأكد من صحة صيغة JSON قبل الاستيراد.');
    }
  };

  const handleGenerateDraft = async () => {
    setBusy(true);
    setDraftMsg(null);
    try {
      const res = await api.adminGenerateAiDraft({ lessonId: draftLessonId });
      setDraftMsg(`تم توليد مسودة السؤال (${res.question.id}) وإضافتها إلى قائمة المراجعة.`);
      await loadAdminData();
    } catch (err) {
      setDraftMsg(err instanceof Error ? err.message : 'تعذر توليد مسودة حالياً.');
    } finally {
      setBusy(false);
    }
  };

  if (!authChecked) {
    return <div className="py-12 text-center text-sm text-slate-500">جارٍ التحقق من حالة صلاحيات الإدارة...</div>;
  }

  // Auth Gate (Protected Admin Console)
  if (!isAuthed) {
    return (
      <div className="max-w-md mx-auto bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-[#e6f0f2] dark:bg-[#1f343c] text-[#134e5e] dark:text-[#7ac2d4] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </span>
          <div>
            <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              لوحة الإدارة وسجل المصادر
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              محمية بصلاحيات مدير المحتوى
            </p>
          </div>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {claimed
            ? envConfigured
              ? 'أدخل رمز الإدارة المضبوط عبر متغير البيئة (ADMIN_PASSCODE) للوصول إلى إدارة الأسئلة وتقارير المصادر.'
              : 'أدخل كلمة مرور الإدارة التي تم إعدادها للوصول إلى إدارة المحتوى والمصادر وسجل التدقيق.'
            : 'الإعداد الأولي لمرة واحدة: عيّن كلمة مرور للإدارة (6 أحرف على الأقل) لحماية لوحة التحكم وسجل الاستيراد. يمكنك أيضاً ضبط ADMIN_PASSCODE على الخادم.'}
        </p>

        <form onSubmit={handleAuthSubmit} className="space-y-4">
          <div>
            <label htmlFor="admin-passcode" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              {claimed ? 'كلمة مرور الإدارة' : 'تعيين كلمة مرور الإدارة'}
            </label>
            <input
              id="admin-passcode"
              type="password"
              required
              minLength={claimed ? 1 : 6}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="••••••"
              className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-slate-900 dark:text-white outline-none focus:border-[#134e5e]"
            />
          </div>

          {authError && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-xs sm:text-sm text-red-800 dark:text-red-200">
              {authError}
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-2.5 rounded-xl bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-sm font-semibold disabled:opacity-50"
          >
            {authLoading ? 'جارٍ التحقق...' : claimed ? 'دخول الإدارة' : 'حفظ كلمة المرور والدخول'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            الإدارة وتدقيق المصادر
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            تقرير التحقق الفعلي من الملفات المرفقة والأسئلة والتعارضات وسجل التدقيق الإداري.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 text-sm text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <LogOut className="w-4 h-4" />
          <span>تسجيل خروج الإدارة</span>
        </button>
      </header>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-4 border-b border-slate-200 dark:border-slate-800 text-sm">
        {[
          { key: 'sources' as const, label: 'تقرير المصادر والتعارضات' },
          { key: 'questions' as const, label: 'الأسئلة والاستيراد والتصدير' },
          { key: 'review' as const, label: `قائمة المراجعة الذكية (${reviewQueue.length})` },
          { key: 'audit' as const, label: 'سجل التدقيق والأحداث' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`pb-3 border-b-2 font-medium whitespace-nowrap ${
              tab === t.key
                ? 'border-[#134e5e] text-[#134e5e] dark:border-[#5eaec2] dark:text-white'
                : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Sources & Import Verification Report */}
      {tab === 'sources' && overview && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">أسئلة الملف التكميلي الأصلية</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                {overview.importReport.totalOriginalQuestions} / {overview.importReport.targetOriginalQuestions}
              </div>
            </div>
            <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">كتاب التقييمات الرسمي</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-amber-700 dark:text-amber-400 mt-1">
                {overview.importReport.totalAssessmentQuestions}
              </div>
              <div className="text-xs text-slate-500">بانتظار رفع الملف (88 ص)</div>
            </div>
            <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">أسئلة إضافية مستخلصة</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4] mt-1">
                {overview.importReport.totalAdditionalQuestions}
              </div>
            </div>
            <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500 dark:text-slate-400">تعارضات مفتوحة / مؤجلة</div>
              <div className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1">
                {overview.importReport.openConflictsCount}
              </div>
            </div>
          </section>

          {/* Source Documents Manifest */}
          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
              سجل المصادر (Source Manifest)
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {overview.sources.map((src) => (
                <div key={src.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        أولوية {src.sourcePriority} · {src.academicYear} · {src.filename}
                      </div>
                      <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                        {src.title}
                      </h3>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        src.status === 'processed'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {src.status === 'processed' ? '✓ تمت المعالجة' : 'بانتظار الرفع'} ·{' '}
                      <span className="font-mono tabular-nums">
                        {src.processedPages}/{src.totalPages} ص
                      </span>
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {src.notes}
                  </p>
                  {src.officialUrl && (
                    <a
                      href={src.officialUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#134e5e] dark:text-[#7ac2d4] hover:underline"
                    >
                      <span>رابط المصدر الرسمي</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ))}
            </div>
          </section>

          {/* Per-Lesson Verification Table */}
          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
              التغطية والتوزيع لكل درس (12 درساً)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="text-right p-3">الدرس</th>
                    <th className="text-center p-3">أصلي</th>
                    <th className="text-center p-3">إضافي</th>
                    <th className="text-center p-3">تقييمات رسمية</th>
                    <th className="text-center p-3">اختيار</th>
                    <th className="text-center p-3">صح/خطأ</th>
                    <th className="text-center p-3">أكمل</th>
                    <th className="text-center p-3">مقالي</th>
                    <th className="text-center p-3">الإجمالي</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {overview.importReport.byLesson.map((row) => (
                    <tr key={row.lessonId}>
                      <td className="p-3 font-sans text-right text-slate-900 dark:text-white">
                        و{row.unitOrder}: {row.lessonTitle}
                      </td>
                      <td className="p-3 text-center text-emerald-700 dark:text-emerald-400">{row.originalCount}</td>
                      <td className="p-3 text-center">{row.additionalCount}</td>
                      <td className="p-3 text-center text-slate-400">{row.assessmentCount}</td>
                      <td className="p-3 text-center">{row.mcqCount}</td>
                      <td className="p-3 text-center">{row.tfCount}</td>
                      <td className="p-3 text-center">{row.fillCount}</td>
                      <td className="p-3 text-center">{row.essayCount}</td>
                      <td className="p-3 text-center font-bold">{row.totalCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Conflicts Panel */}
          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
              سجل التعارضات والملاحظات التحريرية ({overview.conflicts.length})
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {overview.conflicts.map((c) => (
                <div key={c.id} className="p-5 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {c.sourceAPage}
                        {c.sourceBPage ? ` · ${c.sourceBPage}` : ''}
                      </div>
                      <h3 className="font-semibold text-base text-slate-900 dark:text-white">{c.title}</h3>
                    </div>
                    <select
                      aria-label={`حالة التعارض ${c.title}`}
                      value={c.status}
                      onChange={(e) => handleConflictStatus(c, e.target.value as SourceConflict['status'])}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-xs"
                    >
                      <option value="open">مفتوح للمراجعة</option>
                      <option value="deferred_until_moe_upload">مؤجل لحين رفع كتب الوزارة</option>
                      <option value="resolved">تمت المراجعة والحسم</option>
                    </select>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{c.description}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: Questions Management + Export/Import */}
      {tab === 'questions' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                تصدير واستيراد الأسئلة (JSON / CSV)
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => api.adminExportFile('json')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-medium"
                >
                  <Download className="w-4 h-4" />
                  تصدير JSON
                </button>
                <button
                  type="button"
                  onClick={() => api.adminExportFile('csv')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs sm:text-sm font-medium"
                >
                  <Download className="w-4 h-4" />
                  تصدير CSV
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-slate-600 dark:text-slate-400">
                استيراد جماعي بصيغة JSON (تُضاف الأسئلة تلقائياً إلى قائمة المراجعة أولاً)
              </label>
              <textarea
                rows={3}
                dir="ltr"
                value={importJson}
                onChange={(e) => setImportJson(e.target.value)}
                placeholder='{"questions": [{"unitId":"u1","lessonId":"u1-l1","type":"mcq","prompt":"...","correctAnswer":"أ"}]}'
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] font-mono text-xs"
              />
              <button
                type="button"
                onClick={handleBulkImport}
                disabled={!importJson.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#134e5e] text-white text-xs sm:text-sm font-semibold disabled:opacity-40"
              >
                <Upload className="w-4 h-4" />
                استيراد إلى قائمة المراجعة
              </button>
              {importMsg && <p className="text-xs text-[#134e5e] dark:text-[#7ac2d4]">{importMsg}</p>}
            </div>
          </section>

          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <span className="font-display font-bold text-lg text-slate-900 dark:text-white">
                قاعدة الأسئلة ({adminQuestions.length})
              </span>
              <select
                value={qFilter}
                onChange={(e) => setQFilter(e.target.value as 'all' | 'original' | 'needs_review')}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0f171a] text-xs"
              >
                <option value="all">جميع الأسئلة</option>
                <option value="original">الأسئلة الأصلية فقط (168)</option>
                <option value="needs_review">تحتاج مراجعة / تعارض مسجل</option>
              </select>
            </div>
            <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
              {adminQuestions.slice(0, 60).map((q) => (
                <li key={q.id} className="p-4 text-sm space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-slate-500">{q.id} · {q.lessonId}</span>
                    <span className="text-xs text-slate-600 dark:text-slate-400">
                      {VERIFICATION_LABELS[q.verificationStatus]} · {SOURCE_CLASSIFICATION_LABELS[q.sourceClassification]}
                    </span>
                  </div>
                  <p className="font-medium text-slate-900 dark:text-white">{q.prompt}</p>
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {QUESTION_TYPE_LABELS[q.type]} · {q.sourcePageRef}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}

      {/* TAB 3: AI Review Queue */}
      {tab === 'review' && (
        <div className="space-y-6">
          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              توليد مسودة سؤال جديد للمراجعة (اختياري عبر Gemini)
            </h2>
            {!overview?.aiAvailable ? (
              <p className="text-sm text-amber-800 dark:text-amber-200">
                مفتاح Gemini غير مهيأ على الخادم حالياً؛ يمكنك إضافة الأسئلة يدوياً أو عبر الاستيراد الجماعي JSON، ويبقى التعلم الأساسي فعالاً بالكامل.
              </p>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <select
                  value={draftLessonId}
                  onChange={(e) => setDraftLessonId(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-sm"
                >
                  {curriculum.units.flatMap((u) =>
                    u.lessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        و{u.order}: {l.title}
                      </option>
                    ))
                  )}
                </select>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGenerateDraft}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#134e5e] text-white text-sm font-semibold disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{busy ? 'جارٍ التوليد...' : 'توليد مسودة لقائمة المراجعة'}</span>
                </button>
              </div>
            )}
            {draftMsg && <p className="text-xs text-[#134e5e] dark:text-[#7ac2d4]">{draftMsg}</p>}
          </section>

          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
              أسئلة بانتظار المراجعة والنشر ({reviewQueue.length})
            </div>
            {reviewQueue.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                لا توجد مسودات في قائمة المراجعة حالياً. كل سؤال مستورد أو مولَّد ذكياً يمر بهذه القائمة قبل نشره للطلاب أو دخوله الاختبارات.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {reviewQueue.map((q) => (
                  <li key={q.id} className="p-5 space-y-3">
                    <div className="text-xs text-slate-500">
                      {q.lessonId} · {SOURCE_CLASSIFICATION_LABELS[q.sourceClassification]} · {q.sourcePageRef}
                    </div>
                    <p className="font-semibold text-base text-slate-900 dark:text-white">{q.prompt}</p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handlePublishReviewItem(q.id, 'published')}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        اعتماد ونشر
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePublishReviewItem(q.id, 'archived')}
                        className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-medium"
                      >
                        رفض وأرشفة
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: Audit Log & Learning Events */}
      {tab === 'audit' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
              سجل التدقيق الإداري ({auditLogs.length})
            </div>
            {auditLogs.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">لا توجد إجراءات إدارية مسجلة بعد.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm max-h-96 overflow-y-auto">
                {auditLogs.map((log) => (
                  <li key={log.id} className="p-4 space-y-1">
                    <div className="font-semibold text-slate-900 dark:text-white">{log.summary}</div>
                    <div className="text-xs text-slate-500 font-mono">
                      {log.action} · {formatDateAr(log.createdAt)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
              أحداث التعلم الأخيرة ({events.length})
            </div>
            {events.length === 0 ? (
              <p className="p-6 text-sm text-slate-500">لا توجد أحداث تعلم مسجلة بعد.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm max-h-96 overflow-y-auto">
                {events.map((ev) => (
                  <li key={ev.id} className="p-4 flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-800 dark:text-slate-200">{ev.eventType}</span>
                    <span className="text-xs text-slate-500">{formatDateAr(ev.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
