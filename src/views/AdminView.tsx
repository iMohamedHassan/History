import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  Lock,
  LogOut,
  Moon,
  Plus,
  Save,
  Shield,
  Sparkles,
  Sun,
  Upload,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type {
  AdminAuditLog,
  Curriculum,
  Difficulty,
  LearningActivityEvent,
  Lesson,
  Question,
  QuestionType,
  SemesterId,
  SourceConflict,
  Topic,
} from '../../shared/types';
import { api, getAdminToken, type AdminOverviewResponse } from '../lib/api';
import {
  DIFFICULTY_LABELS,
  formatDateAr,
  QUESTION_TYPE_LABELS,
  SEMESTER_SHORT_LABELS,
  SOURCE_CLASSIFICATION_LABELS,
  SOURCE_STATUS_LABELS,
  STORAGE_MODE_LABELS,
  VERIFICATION_LABELS,
} from '../lib/labels';

interface AdminViewProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onExitToApp: () => void;
}

type AdminTab = 'overview' | 'curriculum' | 'questions' | 'review' | 'audit';

interface TopicDraft {
  id: string;
  lessonId: string;
  title: string;
  learningOutcome: string;
  intro: string;
  estimatedMinutes: number;
  sourcePageRef: string;
  published: boolean;
  keyFactsText: string;
  rememberPointsText: string;
  sectionsJson: string;
  definitionsJson: string;
  keyDatesJson: string;
  keyFiguresJson: string;
  keyPlacesJson: string;
  causeEffectJson: string;
}

function topicToDraft(topic: Topic): TopicDraft {
  return {
    id: topic.id,
    lessonId: topic.lessonId,
    title: topic.title,
    learningOutcome: topic.learningOutcome,
    intro: topic.intro ?? '',
    estimatedMinutes: topic.estimatedMinutes ?? 5,
    sourcePageRef: topic.sourcePageRef,
    published: topic.published !== false,
    keyFactsText: (topic.keyFacts ?? []).join('\n'),
    rememberPointsText: (topic.rememberPoints ?? []).join('\n'),
    sectionsJson: JSON.stringify(topic.sections ?? [], null, 2),
    definitionsJson: JSON.stringify(topic.definitions ?? [], null, 2),
    keyDatesJson: JSON.stringify(topic.keyDates ?? [], null, 2),
    keyFiguresJson: JSON.stringify(topic.keyFigures ?? [], null, 2),
    keyPlacesJson: JSON.stringify(topic.keyPlaces ?? [], null, 2),
    causeEffectJson: JSON.stringify(topic.causeEffect ?? [], null, 2),
  };
}

function parseJsonArray<T>(raw: string, fieldName: string): T[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];
  const parsed = JSON.parse(trimmed);
  if (!Array.isArray(parsed)) {
    throw new Error(`حقل ${fieldName} يجب أن يكون مصفوفة JSON صالحة.`);
  }
  return parsed as T[];
}

export function AdminView({ theme, onToggleTheme, onExitToApp }: AdminViewProps) {
  const [authChecked, setAuthChecked] = useState(false);
  const [claimed, setClaimed] = useState(false);
  const [envConfigured, setEnvConfigured] = useState(false);
  const [bootstrapAllowed, setBootstrapAllowed] = useState(false);
  const [storageMode, setStorageMode] = useState<'postgres' | 'dev_json' | 'ephemeral_warning'>('dev_json');
  const [isAuthed, setIsAuthed] = useState(Boolean(getAdminToken()));
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [adminCurriculum, setAdminCurriculum] = useState<Curriculum | null>(null);
  const [adminQuestions, setAdminQuestions] = useState<Question[]>([]);
  const [reviewQueue, setReviewQueue] = useState<Question[]>([]);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [events, setEvents] = useState<LearningActivityEvent[]>([]);
  const [statusBanner, setStatusBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Curriculum & Topic Editor State
  const [curriculumSemesterFilter, setCurriculumSemesterFilter] = useState<'all' | SemesterId>('all');
  const [selectedLessonId, setSelectedLessonId] = useState('u1-l1');
  const [lessonDraft, setLessonDraft] = useState<{
    title: string;
    summary: string;
    objectivesText: string;
    estimatedMinutes: number;
    published: boolean;
  } | null>(null);
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [topicDraft, setTopicDraft] = useState<TopicDraft | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [savingEditor, setSavingEditor] = useState(false);

  // Questions Filters & Editor State
  const [qFilters, setQFilters] = useState({
    semesterId: '' as '' | SemesterId,
    unitId: '',
    lessonId: '',
    topicId: '',
    type: '',
    difficulty: '',
    source: '',
    status: '',
    search: '',
  });
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [creatingQuestion, setCreatingQuestion] = useState(false);
  const [newQuestionDraft, setNewQuestionDraft] = useState({
    semesterId: 'sem1' as SemesterId,
    unitId: 'u1',
    lessonId: 'u1-l1',
    topicId: 'u1-l1-t1',
    type: 'mcq' as QuestionType,
    difficulty: 'foundational' as Difficulty,
    prompt: '',
    correctAnswer: 'أ',
    explanation: '',
    sourcePageRef: 'المصدر التكميلي',
    optionA: '',
    optionB: '',
    optionC: '',
    optionD: '',
  });
  const [importJson, setImportJson] = useState('');
  const [draftLessonId, setDraftLessonId] = useState('u1-l1');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .adminStatus()
      .then((s) => {
        setClaimed(s.claimed);
        setEnvConfigured(s.envConfigured);
        setBootstrapAllowed(s.bootstrapAllowed);
        setStorageMode(s.storageMode);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  const flash = (type: 'ok' | 'err', text: string) => {
    setStatusBanner({ type, text });
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const loadQuestionsOnly = useCallback(async () => {
    const res = await api.adminQuestions({
      semesterId: qFilters.semesterId || undefined,
      unitId: qFilters.unitId || undefined,
      lessonId: qFilters.lessonId || undefined,
      topicId: qFilters.topicId || undefined,
      type: qFilters.type || undefined,
      difficulty: qFilters.difficulty || undefined,
      source: qFilters.source || undefined,
      status: qFilters.status || undefined,
      search: qFilters.search || undefined,
    });
    setAdminQuestions(res.questions);
  }, [qFilters]);

  const loadAdminData = useCallback(async () => {
    try {
      const [ov, currRes, rq, logs, evs] = await Promise.all([
        api.adminOverview(),
        api.adminCurriculum(),
        api.adminQuestions({ status: 'review_queue' }),
        api.adminAuditLogs(),
        api.adminLearningEvents(),
      ]);
      setOverview(ov);
      setStorageMode(ov.storageMode);
      setAdminCurriculum(currRes.curriculum);
      setReviewQueue(rq.questions);
      setAuditLogs(logs.logs);
      setEvents(evs.events);
      await loadQuestionsOnly();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'انتهت جلسة الإدارة، يرجى تسجيل الدخول مجدداً.');
      setIsAuthed(false);
    }
  }, [loadQuestionsOnly]);

  useEffect(() => {
    if (isAuthed) {
      loadAdminData();
    }
  }, [isAuthed, loadAdminData]);

  useEffect(() => {
    if (isAuthed) {
      loadQuestionsOnly().catch(() => undefined);
    }
  }, [isAuthed, qFilters, loadQuestionsOnly]);

  // Sync selected lesson draft whenever lesson selection or curriculum changes
  const allLessons: Array<{ semesterId: SemesterId; unitId: string; unitOrder: number; lesson: Lesson }> = adminCurriculum
    ? adminCurriculum.units.flatMap((u) =>
        u.lessons.map((l) => ({ semesterId: u.semesterId, unitId: u.id, unitOrder: u.order, lesson: l }))
      )
    : [];
  const filteredCurriculumLessons =
    curriculumSemesterFilter === 'all'
      ? allLessons
      : allLessons.filter((x) => x.semesterId === curriculumSemesterFilter);
  const currentLessonEntry =
    filteredCurriculumLessons.find((x) => x.lesson.id === selectedLessonId) ??
    filteredCurriculumLessons[0] ??
    null;
  const currentLesson = currentLessonEntry?.lesson ?? null;

  useEffect(() => {
    if (currentLesson) {
      setLessonDraft({
        title: currentLesson.title,
        summary: currentLesson.summary,
        objectivesText: currentLesson.objectives.join('\n'),
        estimatedMinutes: currentLesson.estimatedMinutes ?? 15,
        published: currentLesson.published !== false,
      });
      if (!selectedTopicId || !currentLesson.topics.some((t) => t.id === selectedTopicId)) {
        const first = currentLesson.topics[0];
        setSelectedTopicId(first ? first.id : null);
        setTopicDraft(first ? topicToDraft(first) : null);
      }
    }
  }, [currentLesson, selectedTopicId]);

  const handleSelectTopic = (topic: Topic) => {
    setSelectedTopicId(topic.id);
    setTopicDraft(topicToDraft(topic));
    setPreviewMode(false);
  };

  const handleAuthSubmit = async (e: FormEvent) => {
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

  const handleSaveLesson = async () => {
    if (!currentLesson || !lessonDraft) return;
    setSavingEditor(true);
    try {
      await api.adminUpdateLesson(currentLesson.id, {
        title: lessonDraft.title.trim(),
        summary: lessonDraft.summary.trim(),
        objectives: lessonDraft.objectivesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        estimatedMinutes: Number(lessonDraft.estimatedMinutes) || 15,
        published: lessonDraft.published,
      });
      await loadAdminData();
      flash('ok', 'تم حفظ بيانات الدرس بنجاح وتسجيل التعديل في سجل التدقيق.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'تعذر حفظ الدرس.');
    } finally {
      setSavingEditor(false);
    }
  };

  const handleAddTopic = async () => {
    if (!currentLesson || !newTopicTitle.trim()) return;
    setSavingEditor(true);
    try {
      const res = await api.adminCreateTopic(currentLesson.id, {
        title: newTopicTitle.trim(),
        learningOutcome: 'تحديد الأفكار الأساسية لهذا الموضوع وشرحها بوضوح.',
        estimatedMinutes: 5,
        published: false,
      });
      setNewTopicTitle('');
      await loadAdminData();
      setSelectedTopicId(res.topic.id);
      setTopicDraft(topicToDraft(res.topic));
      flash('ok', 'تمت إضافة الموضوع الجديد كمسودة غير منشورة.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'تعذر إضافة الموضوع.');
    } finally {
      setSavingEditor(false);
    }
  };

  const handleMoveTopic = async (topicId: string, dir: -1 | 1) => {
    if (!currentLesson) return;
    const ids = currentLesson.topics.map((t) => t.id);
    const idx = ids.indexOf(topicId);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= ids.length) return;
    [ids[idx], ids[nextIdx]] = [ids[nextIdx], ids[idx]];
    try {
      await api.adminReorderTopics(currentLesson.id, ids);
      await loadAdminData();
      flash('ok', 'تم تحديث ترتيب الموضوعات.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'تعذر إعادة ترتيب الموضوعات.');
    }
  };

  const handleSaveTopic = async () => {
    if (!topicDraft) return;
    setSavingEditor(true);
    try {
      const sections = parseJsonArray<NonNullable<Topic['sections']>[number]>(
        topicDraft.sectionsJson,
        'الأقسام التعليمية'
      );
      const definitions = parseJsonArray<NonNullable<Topic['definitions']>[number]>(
        topicDraft.definitionsJson,
        'المفاهيم والتعريفات'
      );
      const keyDates = parseJsonArray<NonNullable<Topic['keyDates']>[number]>(
        topicDraft.keyDatesJson,
        'التسلسل الزمني'
      );
      const keyFigures = parseJsonArray<NonNullable<Topic['keyFigures']>[number]>(
        topicDraft.keyFiguresJson,
        'الشخصيات المحورية'
      );
      const keyPlaces = parseJsonArray<NonNullable<Topic['keyPlaces']>[number]>(
        topicDraft.keyPlacesJson,
        'الأماكن والمواقع'
      );
      const causeEffect = parseJsonArray<NonNullable<Topic['causeEffect']>[number]>(
        topicDraft.causeEffectJson,
        'السبب والنتيجة'
      );

      await api.adminUpdateTopic(topicDraft.id, {
        title: topicDraft.title.trim(),
        learningOutcome: topicDraft.learningOutcome.trim(),
        intro: topicDraft.intro.trim(),
        estimatedMinutes: Number(topicDraft.estimatedMinutes) || 5,
        sourcePageRef: topicDraft.sourcePageRef.trim(),
        published: topicDraft.published,
        keyFacts: topicDraft.keyFactsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        rememberPoints: topicDraft.rememberPointsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        sections,
        definitions,
        keyDates,
        keyFigures,
        keyPlaces,
        causeEffect,
      });
      await loadAdminData();
      flash('ok', 'تم حفظ محتوى الموضوع بنجاح.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'تحقق من صحة صيغة JSON قبل الحفظ.');
    } finally {
      setSavingEditor(false);
    }
  };

  const handleSaveEditedQuestion = async () => {
    if (!editingQuestion) return;
    try {
      await api.adminUpdateQuestion(editingQuestion.id, {
        prompt: editingQuestion.prompt,
        semesterId: editingQuestion.semesterId,
        unitId: editingQuestion.unitId,
        lessonId: editingQuestion.lessonId,
        topicId: editingQuestion.topicId,
        difficulty: editingQuestion.difficulty,
        explanation: editingQuestion.explanation,
        sourcePageRef: editingQuestion.sourcePageRef,
        publicationStatus: editingQuestion.publicationStatus,
        verificationStatus: editingQuestion.verificationStatus,
      });
      setEditingQuestion(null);
      await loadAdminData();
      flash('ok', 'تم تحديث السؤال بنجاح.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'تعذر تحديث السؤال.');
    }
  };

  const handleCreateQuestion = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const payload: Partial<Question> = {
        semesterId: newQuestionDraft.semesterId,
        unitId: newQuestionDraft.unitId,
        lessonId: newQuestionDraft.lessonId,
        topicId: newQuestionDraft.topicId,
        type: newQuestionDraft.type,
        difficulty: newQuestionDraft.difficulty,
        prompt: newQuestionDraft.prompt.trim(),
        explanation: newQuestionDraft.explanation.trim(),
        sourcePageRef: newQuestionDraft.sourcePageRef.trim(),
        correctAnswer:
          newQuestionDraft.type === 'true_false'
            ? newQuestionDraft.correctAnswer === 'true'
            : newQuestionDraft.correctAnswer,
      };
      if (newQuestionDraft.type === 'mcq') {
        payload.options = [
          { id: 'أ', text: newQuestionDraft.optionA.trim() },
          { id: 'ب', text: newQuestionDraft.optionB.trim() },
          { id: 'ج', text: newQuestionDraft.optionC.trim() },
          { id: 'د', text: newQuestionDraft.optionD.trim() },
        ];
      }
      await api.adminCreateQuestion(payload);
      setCreatingQuestion(false);
      setNewQuestionDraft((prev) => ({
        ...prev,
        prompt: '',
        explanation: '',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
      }));
      await loadAdminData();
      flash('ok', 'تمت إضافة السؤال إلى قائمة المراجعة بنجاح.');
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'تعذر إنشاء السؤال.');
    }
  };

  const handleConflictStatus = async (c: SourceConflict, status: SourceConflict['status']) => {
    await api.adminUpdateConflict(c.id, { status });
    await loadAdminData();
    flash('ok', 'تم تحديث حالة التعارض.');
  };

  const handlePublishReviewItem = async (id: string, status: 'published' | 'archived') => {
    await api.adminUpdateQuestion(id, {
      publicationStatus: status,
      verificationStatus: status === 'published' ? 'verified' : 'rejected',
    });
    await loadAdminData();
    flash('ok', status === 'published' ? 'تم اعتماد السؤال ونشره للطلاب.' : 'تم رفض السؤال وأرشفته.');
  };

  const handleBulkImport = async () => {
    try {
      const parsed = JSON.parse(importJson);
      const arr = Array.isArray(parsed) ? parsed : parsed.questions;
      const res = await api.adminImportQuestions(arr);
      setImportJson('');
      await loadAdminData();
      flash('ok', `تم استيراد ${res.addedCount} سؤالاً إلى قائمة المراجعة (${res.errors.length} أخطاء تحقق).`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'تأكد من صحة صيغة JSON قبل الاستيراد.');
    }
  };

  const handleGenerateDraft = async () => {
    setBusy(true);
    try {
      const res = await api.adminGenerateAiDraft({ lessonId: draftLessonId });
      await loadAdminData();
      flash('ok', `تم توليد مسودة السؤال (${res.question.id}) وإضافتها لقائمة المراجعة.`);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'تعذر توليد مسودة حالياً.');
    } finally {
      setBusy(false);
    }
  };

  // Safe preview parser for live topic textbook preview
  let previewSections: NonNullable<Topic['sections']> = [];
  let previewDefs: NonNullable<Topic['definitions']> = [];
  let previewDates: NonNullable<Topic['keyDates']> = [];
  let previewParseError: string | null = null;
  if (previewMode && topicDraft) {
    try {
      previewSections = parseJsonArray(topicDraft.sectionsJson, 'الأقسام');
      previewDefs = parseJsonArray(topicDraft.definitionsJson, 'التعريفات');
      previewDates = parseJsonArray(topicDraft.keyDatesJson, 'التواريخ');
    } catch (err) {
      previewParseError = err instanceof Error ? err.message : 'خطأ في تنسيق JSON للمعاينة.';
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f5f7f8] text-[#172125] dark:bg-[#0d1417] dark:text-[#edf2f4]">
      {/* Isolated Admin Console Header (completely separate from student UI) */}
      <header className="sticky top-0 z-40 h-16 bg-[#13323b] text-white border-b border-[#0d242b]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              <Shield className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <div className="font-display font-bold text-sm sm:text-base truncate">
                إدارة منصة التاريخ الوطني
              </div>
              <div className="text-[11px] text-white/75 truncate">
                {STORAGE_MODE_LABELS[storageMode]}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="تبديل المظهر"
              className="p-2 rounded-lg text-white/85 hover:bg-white/10"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onExitToApp}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              <span>واجهة الطالب</span>
            </button>
            {isAuthed && (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600/80 hover:bg-rose-600 text-xs font-medium"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {!authChecked ? (
          <div className="py-16 text-center text-sm text-slate-500">
            جارٍ التحقق من إعدادات الحماية الإدارية...
          </div>
        ) : !isAuthed ? (
          <div className="max-w-md mx-auto bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 space-y-5 mt-8">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#e6f0f2] dark:bg-[#1f343c] text-[#134e5e] dark:text-[#7ac2d4] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </span>
              <div>
                <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                  الدخول الإداري المحمي
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  معزول بالكامل عن واجهة الطلاب
                </p>
              </div>
            </div>

            {!claimed && !bootstrapAllowed ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-sm text-amber-900 dark:text-amber-200 space-y-2 leading-relaxed">
                <p className="font-semibold">تم تعطيل الإعداد المفتوح في بيئة الإنتاج.</p>
                <p>
                  للوصول إلى لوحة الإدارة، اضبط متغير البيئة{' '}
                  <code dir="ltr" className="font-mono font-bold px-1 py-0.5 rounded bg-amber-100 dark:bg-amber-900/50">
                    ADMIN_PASSCODE
                  </code>{' '}
                  على الخادم وأعد تشغيل التطبيق.
                </p>
              </div>
            ) : (
              <>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {claimed
                    ? envConfigured
                      ? 'أدخل رمز الإدارة المضبوط عبر متغير البيئة ADMIN_PASSCODE للمتابعة.'
                      : 'أدخل كلمة مرور الإدارة المسجلة للوصول إلى محرر المنهج والأسئلة وسجل التدقيق.'
                    : 'الإعداد الأولي المحلي (للمطور فقط): عيّن كلمة مرور للإدارة (6 أحرف على الأقل) لحماية لوحة التحكم.'}
                </p>

                <form onSubmit={handleAuthSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="admin-passcode" className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      {claimed ? 'كلمة مرور الإدارة' : 'تعيين كلمة مرور الإدارة'}
                    </label>
                    <input
                      id="admin-passcode"
                      type="password"
                      dir="ltr"
                      required
                      minLength={claimed ? 1 : 6}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-slate-900 dark:text-white text-left outline-none focus:border-[#134e5e]"
                    />
                  </div>

                  {authError && (
                    <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 text-xs sm:text-sm text-red-800 dark:text-red-200">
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
              </>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {statusBanner && (
              <div
                role="status"
                className={`p-3.5 rounded-xl text-sm border ${
                  statusBanner.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-200'
                    : 'bg-red-50 border-red-200 text-red-900 dark:bg-red-950/30 dark:border-red-900 dark:text-red-200'
                }`}
              >
                {statusBanner.text}
              </div>
            )}

            {/* Admin Tabs */}
            <nav aria-label="أقسام الإدارة" className="flex flex-wrap items-center gap-5 border-b border-slate-200 dark:border-slate-800 text-sm">
              {[
                { key: 'overview' as const, label: 'النظرة العامة والمصادر' },
                { key: 'curriculum' as const, label: 'محرر المنهج والموضوعات' },
                { key: 'questions' as const, label: `إدارة الأسئلة (${adminQuestions.length})` },
                { key: 'review' as const, label: `قائمة المراجعة (${reviewQueue.length})` },
                { key: 'audit' as const, label: 'سجل التدقيق والأحداث' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`pb-3 border-b-2 font-medium whitespace-nowrap transition-colors ${
                    tab === t.key
                      ? 'border-[#134e5e] text-[#134e5e] dark:border-[#5eaec2] dark:text-white'
                      : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </nav>

            {/* TAB 1: Overview, Sources & Conflicts */}
            {tab === 'overview' && overview && (
              <div className="space-y-6">
                <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                    <div className="text-xs text-slate-500 dark:text-slate-400">الوحدات / الدروس / الموضوعات</div>
                    <div dir="ltr" className="font-mono text-2xl font-bold tabular-nums text-slate-900 dark:text-white mt-1 text-right">
                      {overview.importReport.totalUnits} / {overview.importReport.totalLessons} / {overview.importReport.totalTopics}
                    </div>
                  </div>
                  <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                    <div className="text-xs text-slate-500 dark:text-slate-400">الأسئلة الأصلية (ف1)</div>
                    <div dir="ltr" className="font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400 mt-1 text-right">
                      {overview.importReport.totalOriginalQuestions} / {overview.importReport.targetOriginalQuestions}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      +{overview.importReport.totalAdditionalQuestions} سؤال إضافي
                    </div>
                  </div>
                  <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                    <div className="text-xs text-slate-500 dark:text-slate-400">أسئلة كتاب الطالب الرسمي</div>
                    <div className="font-mono text-2xl font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4] mt-1">
                      {overview.importReport.totalOfficialTextbookQuestions}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      كتب التقييمات بانتظار الرفع ({overview.importReport.totalAssessmentQuestions})
                    </div>
                  </div>
                  <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                    <div className="text-xs text-slate-500 dark:text-slate-400">الطلاب المسجلون / المحاولات</div>
                    <div dir="ltr" className="font-mono text-2xl font-bold tabular-nums text-[#134e5e] dark:text-[#7ac2d4] mt-1 text-right">
                      {overview.analytics.registeredStudents} / {overview.analytics.totalAttempts}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      تعارضات مفتوحة: {overview.importReport.openConflictsCount}
                    </div>
                  </div>
                </section>

                {/* Per-semester Summary Cards */}
                {overview.importReport.bySemester && overview.importReport.bySemester.length > 0 && (
                  <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {overview.importReport.bySemester.map((sem) => (
                      <div
                        key={sem.id}
                        className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-2"
                      >
                        <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                          {sem.title}
                        </h3>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600 dark:text-slate-300 font-mono tabular-nums">
                          <span>{sem.totalUnits} وحدات</span>
                          <span>{sem.totalLessons} درساً</span>
                          <span>{sem.totalTopics} موضوعاً</span>
                          <span className="font-bold text-[#134e5e] dark:text-[#7ac2d4]">
                            {sem.totalQuestions} سؤالاً
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          أصلي: {sem.originalQuestions} · كتاب الطالب: {sem.officialTextbookQuestions} · إضافي: {sem.additionalQuestions} · تقييمات: {sem.assessmentQuestions}
                        </div>
                      </div>
                    ))}
                  </section>
                )}

                {/* Source Manifest */}
                <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
                    سجل المصادر الرسمية والتكميلية
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {overview.sources.map((src) => (
                      <div key={src.id} className="p-5 space-y-2">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-[#b5652b] dark:text-[#e59862]">
                                {SEMESTER_SHORT_LABELS[src.semesterId] ?? src.semesterId}
                              </span>{' '}
                              · أولوية {src.sourcePriority} · {src.academicYear} · <span dir="ltr">{src.filename}</span>
                            </div>
                            <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                              {src.title}
                            </h3>
                          </div>
                          <span
                            className={`text-xs font-semibold ${
                              src.status === 'processed'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : src.status === 'partially_processed'
                                  ? 'text-[#134e5e] dark:text-[#7ac2d4]'
                                  : 'text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {SOURCE_STATUS_LABELS[src.status] ?? src.status} ·{' '}
                            <span dir="ltr" className="font-mono tabular-nums inline-block">
                              {src.processedPages}/{src.totalPages}
                            </span>{' '}
                            ص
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

                {/* Per-lesson Coverage Table */}
                <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
                    توزيع الدروس والموضوعات والأسئلة ({overview.importReport.totalLessons} درساً في الفصلين)
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sm:text-sm border-collapse min-w-[740px]">
                      <thead className="bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-700">
                        <tr>
                          <th className="text-right p-3">الدرس</th>
                          <th className="text-center p-3">الفصل</th>
                          <th className="text-center p-3">الموضوعات</th>
                          <th className="text-center p-3">أصلي</th>
                          <th className="text-center p-3">رسمي</th>
                          <th className="text-center p-3">إضافي</th>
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
                            <td className="p-3 font-sans text-center text-xs text-[#b5652b] dark:text-[#e59862]">
                              {row.semesterId === 'sem2' ? 'ف2' : 'ف1'}
                            </td>
                            <td className="p-3 text-center text-[#134e5e] dark:text-[#7ac2d4]">{row.topicsCount}</td>
                            <td className="p-3 text-center text-emerald-700 dark:text-emerald-400">{row.originalCount}</td>
                            <td className="p-3 text-center text-[#134e5e] dark:text-[#7ac2d4]">{row.officialTextbookCount ?? 0}</td>
                            <td className="p-3 text-center">{row.additionalCount}</td>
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

                {/* Conflicts */}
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

            {/* TAB 2: Curriculum & Topic Content Editor with Live Preview */}
            {tab === 'curriculum' && adminCurriculum && currentLesson && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left sidebar: lesson selector + topic list + reorder */}
                <aside className="lg:col-span-4 space-y-4">
                  <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <label htmlFor="admin-curr-semester" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      الفصل الدراسي
                    </label>
                    <select
                      id="admin-curr-semester"
                      value={curriculumSemesterFilter}
                      onChange={(e) => {
                        const nextSem = e.target.value as 'all' | SemesterId;
                        setCurriculumSemesterFilter(nextSem);
                        const firstLesson =
                          nextSem === 'all'
                            ? allLessons[0]
                            : allLessons.find((x) => x.semesterId === nextSem);
                        if (firstLesson) {
                          setSelectedLessonId(firstLesson.lesson.id);
                          setSelectedTopicId(null);
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-sm"
                    >
                      <option value="all">كلا الفصلين الدراسيين</option>
                      <option value="sem1">الفصل الدراسي الأول</option>
                      <option value="sem2">الفصل الدراسي الثاني</option>
                    </select>
                    <label htmlFor="admin-lesson-select" className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      اختر الدرس لتحرير محتواه وموضوعاته
                    </label>
                    <select
                      id="admin-lesson-select"
                      value={currentLesson.id}
                      onChange={(e) => {
                        setSelectedLessonId(e.target.value);
                        setSelectedTopicId(null);
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-sm"
                    >
                      {filteredCurriculumLessons.map(({ semesterId, unitOrder, lesson }) => (
                        <option key={lesson.id} value={lesson.id}>
                          {semesterId === 'sem2' ? 'ف2' : 'ف1'} · و{unitOrder} · د{lesson.order}: {lesson.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Lesson metadata quick editor */}
                  {lessonDraft && (
                    <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                          بيانات الدرس
                        </h2>
                        <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={lessonDraft.published}
                            onChange={(e) => setLessonDraft({ ...lessonDraft, published: e.target.checked })}
                            className="accent-[#134e5e]"
                          />
                          منشور
                        </label>
                      </div>
                      <input
                        type="text"
                        value={lessonDraft.title}
                        onChange={(e) => setLessonDraft({ ...lessonDraft, title: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-sm"
                      />
                      <textarea
                        rows={2}
                        value={lessonDraft.summary}
                        onChange={(e) => setLessonDraft({ ...lessonDraft, summary: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-xs"
                      />
                      <textarea
                        rows={3}
                        placeholder="أهداف الدرس (هدف في كل سطر)"
                        value={lessonDraft.objectivesText}
                        onChange={(e) => setLessonDraft({ ...lessonDraft, objectivesText: e.target.value })}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-xs"
                      />
                      <button
                        type="button"
                        disabled={savingEditor}
                        onClick={handleSaveLesson}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        حفظ بيانات الدرس
                      </button>
                    </div>
                  )}

                  {/* Ordered Topics in Lesson */}
                  <div className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <h2 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      موضوعات الدرس ({currentLesson.topics.length})
                    </h2>
                    <ul className="space-y-2">
                      {currentLesson.topics.map((tp, idx) => {
                        const active = tp.id === selectedTopicId;
                        return (
                          <li
                            key={tp.id}
                            className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 ${
                              active
                                ? 'border-[#134e5e] bg-[#e6f0f2]/60 dark:border-[#5eaec2] dark:bg-[#1f343c]/60'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectTopic(tp)}
                              className="text-right min-w-0 flex-1"
                            >
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {idx + 1}. {tp.title}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {tp.published === false ? 'مسودة' : 'منشور'} · {tp.estimatedMinutes ?? 5} د
                              </div>
                            </button>
                            <div className="flex flex-col gap-0.5 shrink-0">
                              <button
                                type="button"
                                aria-label="تحريك للأعلى"
                                disabled={idx === 0}
                                onClick={() => handleMoveTopic(tp.id, -1)}
                                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                              >
                                <ArrowUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label="تحريك للأسفل"
                                disabled={idx === currentLesson.topics.length - 1}
                                onClick={() => handleMoveTopic(tp.id, 1)}
                                className="p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-30"
                              >
                                <ArrowDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <input
                        type="text"
                        value={newTopicTitle}
                        onChange={(e) => setNewTopicTitle(e.target.value)}
                        placeholder="عنوان موضوع جديد..."
                        className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-xs"
                      />
                      <button
                        type="button"
                        disabled={!newTopicTitle.trim() || savingEditor}
                        onClick={handleAddTopic}
                        className="px-3 py-1.5 rounded-lg bg-[#134e5e] text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        إضافة
                      </button>
                    </div>
                  </div>
                </aside>

                {/* Right pane: Full Topic Editor / Live Textbook Preview */}
                <section className="lg:col-span-8 bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
                  {!topicDraft ? (
                    <p className="text-sm text-slate-500 py-8 text-center">اختر موضوعاً من القائمة لتحريره.</p>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                        <div>
                          <div className="text-xs font-mono text-slate-500">{topicDraft.id}</div>
                          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                            تحرير محتوى الموضوع
                          </h2>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewMode((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            {previewMode ? <Edit3 className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{previewMode ? 'العودة للتحرير' : 'معاينة كما يراه الطالب'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={savingEditor}
                            onClick={handleSaveTopic}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#134e5e] hover:bg-[#0e3d4a] text-white text-xs font-semibold disabled:opacity-50"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>{savingEditor ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}</span>
                          </button>
                        </div>
                      </div>

                      {previewMode ? (
                        <div className="space-y-6 bg-[#f5f7f8] dark:bg-[#0d1417] p-5 rounded-xl border border-slate-200 dark:border-slate-800">
                          {previewParseError ? (
                            <div className="p-3 rounded-lg bg-red-50 text-red-800 text-xs">{previewParseError}</div>
                          ) : (
                            <>
                              <div className="space-y-2">
                                <div className="text-xs text-slate-500">
                                  نحو {topicDraft.estimatedMinutes} دقائق · {topicDraft.sourcePageRef}
                                </div>
                                <h3 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
                                  {topicDraft.title}
                                </h3>
                                <p className="text-xs border-r-2 border-[#b5652b] pr-3 text-slate-600 dark:text-slate-300">
                                  <strong>هدف الموضوع:</strong> {topicDraft.learningOutcome}
                                </p>
                                {topicDraft.intro && (
                                  <p className="text-sm leading-7 text-slate-800 dark:text-slate-200 pt-1">
                                    {topicDraft.intro}
                                  </p>
                                )}
                              </div>
                              {previewSections.map((sec, idx) => (
                                <div key={idx} className="space-y-2 bg-white dark:bg-[#141e22] p-4 rounded-xl border border-slate-200 dark:border-slate-800">
                                  <h4 className="font-display font-bold text-base text-[#134e5e] dark:text-[#6cb8cb]">
                                    {sec.heading}
                                  </h4>
                                  {sec.paragraphs?.map((p, i) => (
                                    <p key={i} className="text-sm leading-7 text-slate-700 dark:text-slate-200">{p}</p>
                                  ))}
                                  {sec.bullets && sec.bullets.length > 0 && (
                                    <ul className="list-disc pr-5 text-sm leading-7 space-y-1">
                                      {sec.bullets.map((b, i) => (
                                        <li key={i}>{b}</li>
                                      ))}
                                    </ul>
                                  )}
                                </div>
                              ))}
                              {previewDefs.length > 0 && (
                                <div className="bg-white dark:bg-[#141e22] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                                  <div className="flex items-center gap-1.5 font-bold text-sm text-[#134e5e] dark:text-[#6cb8cb]">
                                    <BookOpen className="w-4 h-4" /> مفاهيم أساسية
                                  </div>
                                  {previewDefs.map((d, i) => (
                                    <div key={i} className="text-sm">
                                      <strong>{d.term}:</strong> {d.definition}
                                    </div>
                                  ))}
                                </div>
                              )}
                              {previewDates.length > 0 && (
                                <div className="bg-white dark:bg-[#141e22] p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5">
                                  <div className="font-bold text-sm text-[#134e5e] dark:text-[#6cb8cb]">التسلسل الزمني</div>
                                  {previewDates.map((d, i) => (
                                    <div key={i} className="text-sm">
                                      <span className="font-mono font-bold text-[#964f1d] dark:text-[#e59862]">{d.date}:</span>{' '}
                                      {d.event}
                                    </div>
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-4 text-sm">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div className="sm:col-span-2">
                              <label className="block text-xs font-medium text-slate-500 mb-1">عنوان الموضوع</label>
                              <input
                                type="text"
                                value={topicDraft.title}
                                onChange={(e) => setTopicDraft({ ...topicDraft, title: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                              />
                            </div>
                            <div className="flex items-end gap-3">
                              <div className="flex-1">
                                <label className="block text-xs font-medium text-slate-500 mb-1">الدقائق</label>
                                <input
                                  type="number"
                                  min={1}
                                  max={60}
                                  value={topicDraft.estimatedMinutes}
                                  onChange={(e) =>
                                    setTopicDraft({ ...topicDraft, estimatedMinutes: Number(e.target.value) })
                                  }
                                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] font-mono"
                                />
                              </div>
                              <label className="flex items-center gap-1.5 text-xs pb-2.5 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={topicDraft.published}
                                  onChange={(e) => setTopicDraft({ ...topicDraft, published: e.target.checked })}
                                  className="accent-[#134e5e]"
                                />
                                منشور
                              </label>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">هدف الموضوع التعليمي</label>
                              <input
                                type="text"
                                value={topicDraft.learningOutcome}
                                onChange={(e) => setTopicDraft({ ...topicDraft, learningOutcome: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">مرجع المصدر والصفحة</label>
                              <input
                                type="text"
                                value={topicDraft.sourcePageRef}
                                onChange={(e) => setTopicDraft({ ...topicDraft, sourcePageRef: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1">الفقرة التمهيدية</label>
                            <textarea
                              rows={2}
                              value={topicDraft.intro}
                              onChange={(e) => setTopicDraft({ ...topicDraft, intro: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">
                                الحقائق الرئيسية (سطر لكل حقيقة)
                              </label>
                              <textarea
                                rows={4}
                                value={topicDraft.keyFactsText}
                                onChange={(e) => setTopicDraft({ ...topicDraft, keyFactsText: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-xs"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">
                                نقاط للحفظ والتمييز (سطر لكل نقطة)
                              </label>
                              <textarea
                                rows={4}
                                value={topicDraft.rememberPointsText}
                                onChange={(e) => setTopicDraft({ ...topicDraft, rememberPointsText: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-xs"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-slate-500 mb-1">
                              الأقسام التعليمية التفصيلية (JSON)
                            </label>
                            <textarea
                              rows={6}
                              dir="ltr"
                              value={topicDraft.sectionsJson}
                              onChange={(e) => setTopicDraft({ ...topicDraft, sectionsJson: e.target.value })}
                              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] font-mono text-xs text-left"
                            />
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">التعريفات (JSON)</label>
                              <textarea
                                rows={4}
                                dir="ltr"
                                value={topicDraft.definitionsJson}
                                onChange={(e) => setTopicDraft({ ...topicDraft, definitionsJson: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] font-mono text-xs text-left"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">التسلسل الزمني (JSON)</label>
                              <textarea
                                rows={4}
                                dir="ltr"
                                value={topicDraft.keyDatesJson}
                                onChange={(e) => setTopicDraft({ ...topicDraft, keyDatesJson: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] font-mono text-xs text-left"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">الشخصيات (JSON)</label>
                              <textarea
                                rows={3}
                                dir="ltr"
                                value={topicDraft.keyFiguresJson}
                                onChange={(e) => setTopicDraft({ ...topicDraft, keyFiguresJson: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] font-mono text-xs text-left"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-slate-500 mb-1">السبب والنتيجة (JSON)</label>
                              <textarea
                                rows={3}
                                dir="ltr"
                                value={topicDraft.causeEffectJson}
                                onChange={(e) => setTopicDraft({ ...topicDraft, causeEffectJson: e.target.value })}
                                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] font-mono text-xs text-left"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </section>
              </div>
            )}

            {/* TAB 3: Questions Management (Filters, Create, Edit/Reassign, Import/Export) */}
            {tab === 'questions' && adminCurriculum && (
              <div className="space-y-6">
                {/* Export / Import / Create bar */}
                <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                      الأسئلة والاستيراد والتصدير
                    </h2>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCreatingQuestion((v) => !v)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#134e5e] text-white text-xs font-semibold"
                      >
                        <Plus className="w-4 h-4" />
                        سؤال جديد
                      </button>
                      <button
                        type="button"
                        onClick={() => api.adminExportFile('json', qFilters.semesterId || undefined)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-medium"
                      >
                        <Download className="w-4 h-4" />
                        JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => api.adminExportFile('csv', qFilters.semesterId || undefined)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-600 text-xs font-medium"
                      >
                        <Download className="w-4 h-4" />
                        CSV
                      </button>
                    </div>
                  </div>

                  {creatingQuestion && (
                    <form
                      onSubmit={handleCreateQuestion}
                      className="p-4 rounded-xl bg-slate-50 dark:bg-[#0d1417] border border-slate-200 dark:border-slate-800 space-y-3 text-xs"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <select
                          value={newQuestionDraft.lessonId}
                          onChange={(e) => {
                            const entry = allLessons.find((x) => x.lesson.id === e.target.value);
                            setNewQuestionDraft((prev) => ({
                              ...prev,
                              semesterId: entry?.semesterId ?? 'sem1',
                              unitId: entry?.unitId ?? 'u1',
                              lessonId: e.target.value,
                              topicId: entry?.lesson.topics[0]?.id ?? '',
                            }));
                          }}
                          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22]"
                        >
                          {allLessons.map(({ semesterId, unitOrder, lesson }) => (
                            <option key={lesson.id} value={lesson.id}>
                              {semesterId === 'sem2' ? 'ف2' : 'ف1'} · و{unitOrder}: {lesson.title}
                            </option>
                          ))}
                        </select>
                        <select
                          value={newQuestionDraft.topicId}
                          onChange={(e) => setNewQuestionDraft((prev) => ({ ...prev, topicId: e.target.value }))}
                          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22]"
                        >
                          {(allLessons.find((x) => x.lesson.id === newQuestionDraft.lessonId)?.lesson.topics ?? []).map(
                            (t) => (
                              <option key={t.id} value={t.id}>
                                {t.title}
                              </option>
                            )
                          )}
                        </select>
                        <select
                          value={newQuestionDraft.type}
                          onChange={(e) =>
                            setNewQuestionDraft((prev) => ({
                              ...prev,
                              type: e.target.value as QuestionType,
                              correctAnswer: e.target.value === 'true_false' ? 'true' : 'أ',
                            }))
                          }
                          className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22]"
                        >
                          <option value="mcq">اختيار من متعدد</option>
                          <option value="true_false">صح أو خطأ</option>
                          <option value="fill_blank">أكمل العبارة</option>
                          <option value="essay">مقالي / تحليلي</option>
                        </select>
                      </div>

                      <input
                        type="text"
                        required
                        placeholder="نص السؤال..."
                        value={newQuestionDraft.prompt}
                        onChange={(e) => setNewQuestionDraft((prev) => ({ ...prev, prompt: e.target.value }))}
                        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22]"
                      />

                      {newQuestionDraft.type === 'mcq' && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(['optionA', 'optionB', 'optionC', 'optionD'] as const).map((key, idx) => (
                            <input
                              key={key}
                              type="text"
                              required
                              placeholder={`الاختيار (${['أ', 'ب', 'ج', 'د'][idx]})`}
                              value={newQuestionDraft[key]}
                              onChange={(e) => setNewQuestionDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22]"
                            />
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="الإجابة الصحيحة (أ/ب/ج/د أو true/false أو نص)"
                          value={newQuestionDraft.correctAnswer}
                          onChange={(e) => setNewQuestionDraft((prev) => ({ ...prev, correctAnswer: e.target.value }))}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22]"
                        />
                        <input
                          type="text"
                          required
                          placeholder="التفسير والشرح..."
                          value={newQuestionDraft.explanation}
                          onChange={(e) => setNewQuestionDraft((prev) => ({ ...prev, explanation: e.target.value }))}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22]"
                        />
                        <input
                          type="text"
                          placeholder="مرجع الصفحة..."
                          value={newQuestionDraft.sourcePageRef}
                          onChange={(e) => setNewQuestionDraft((prev) => ({ ...prev, sourcePageRef: e.target.value }))}
                          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#141e22]"
                        />
                      </div>

                      <div className="flex gap-2">
                        <button type="submit" className="px-4 py-1.5 rounded-lg bg-[#134e5e] text-white font-semibold">
                          حفظ في قائمة المراجعة
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreatingQuestion(false)}
                          className="px-4 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700"
                        >
                          إلغاء
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Bulk JSON Import */}
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <textarea
                      rows={2}
                      dir="ltr"
                      value={importJson}
                      onChange={(e) => setImportJson(e.target.value)}
                      placeholder='{"questions": [{"unitId":"u1","lessonId":"u1-l1","topicId":"u1-l1-t1","type":"mcq","prompt":"...","correctAnswer":"أ"}]}'
                      className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] font-mono text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleBulkImport}
                      disabled={!importJson.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#134e5e] text-white text-xs font-semibold disabled:opacity-40"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      استيراد جماعي JSON لقائمة المراجعة
                    </button>
                  </div>
                </section>

                {/* Filter Bar & Question List */}
                <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="p-4 border-b border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
                    <input
                      type="search"
                      placeholder="بحث في نص السؤال..."
                      value={qFilters.search}
                      onChange={(e) => setQFilters((p) => ({ ...p, search: e.target.value }))}
                      className="col-span-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                    />
                    <select
                      aria-label="تصفية الأسئلة حسب الفصل"
                      value={qFilters.semesterId}
                      onChange={(e) =>
                        setQFilters((p) => ({
                          ...p,
                          semesterId: e.target.value as '' | SemesterId,
                          unitId: '',
                          lessonId: '',
                          topicId: '',
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                    >
                      <option value="">كلا الفصلين</option>
                      <option value="sem1">الفصل الأول</option>
                      <option value="sem2">الفصل الثاني</option>
                    </select>
                    <select
                      value={qFilters.unitId}
                      onChange={(e) => setQFilters((p) => ({ ...p, unitId: e.target.value, lessonId: '', topicId: '' }))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                    >
                      <option value="">كل الوحدات</option>
                      {adminCurriculum.units
                        .filter((u) => !qFilters.semesterId || u.semesterId === qFilters.semesterId)
                        .map((u) => (
                          <option key={u.id} value={u.id}>و{u.order}: {u.title}</option>
                        ))}
                    </select>
                    <select
                      value={qFilters.lessonId}
                      onChange={(e) => setQFilters((p) => ({ ...p, lessonId: e.target.value, topicId: '' }))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                    >
                      <option value="">كل الدروس</option>
                      {allLessons
                        .filter(
                          (x) =>
                            (!qFilters.semesterId || x.semesterId === qFilters.semesterId) &&
                            (!qFilters.unitId || x.unitId === qFilters.unitId)
                        )
                        .map(({ unitOrder, lesson }) => (
                          <option key={lesson.id} value={lesson.id}>و{unitOrder}-د{lesson.order}: {lesson.title}</option>
                        ))}
                    </select>
                    <select
                      value={qFilters.type}
                      onChange={(e) => setQFilters((p) => ({ ...p, type: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                    >
                      <option value="">كل الأنواع</option>
                      {Object.entries(QUESTION_TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                    <select
                      value={qFilters.source}
                      onChange={(e) => setQFilters((p) => ({ ...p, source: e.target.value }))}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                    >
                      <option value="">كل المصادر</option>
                      <option value="original">الأسئلة الأصلية (168)</option>
                      <option value="official_textbook">كتاب الطالب الرسمي</option>
                      <option value="derived_supplementary">الأسئلة الإضافية</option>
                      <option value="ai_generated">مولد ذكياً</option>
                    </select>
                  </div>

                  <ul className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[560px] overflow-y-auto">
                    {adminQuestions.slice(0, 80).map((q) => (
                      <li key={q.id} className="p-4 text-sm flex items-start justify-between gap-4">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 font-mono">
                            <span className="font-sans font-semibold text-[#b5652b] dark:text-[#e59862]">
                              {SEMESTER_SHORT_LABELS[q.semesterId] ?? q.semesterId}
                            </span>
                            <span>·</span>
                            <span>{q.id}</span>
                            <span>·</span>
                            <span>{q.lessonId} / {q.topicId}</span>
                            <span>·</span>
                            <span className="font-sans">{VERIFICATION_LABELS[q.verificationStatus]}</span>
                          </div>
                          <p className="font-medium text-slate-900 dark:text-white leading-relaxed">{q.prompt}</p>
                          <div className="text-xs text-slate-500">
                            {QUESTION_TYPE_LABELS[q.type]} · {DIFFICULTY_LABELS[q.difficulty]} · {SOURCE_CLASSIFICATION_LABELS[q.sourceClassification]}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingQuestion({ ...q })}
                          className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          تعديل
                        </button>
                      </li>
                    ))}
                    {adminQuestions.length === 0 && (
                      <li className="p-8 text-center text-sm text-slate-500">لا توجد أسئلة مطابقة للفلاتر المحددة.</li>
                    )}
                  </ul>
                </section>
              </div>
            )}

            {/* TAB 4: Review Queue */}
            {tab === 'review' && adminCurriculum && (
              <div className="space-y-6">
                <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3">
                  <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                    توليد مسودة سؤال للمراجعة (اختياري)
                  </h2>
                  {!overview?.aiAvailable ? (
                    <p className="text-sm text-amber-800 dark:text-amber-200">
                      ميزة توليد المسودات الذكية غير مهيأة حالياً؛ يمكنك إضافة الأسئلة يدوياً أو عبر الاستيراد JSON.
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <select
                        value={draftLessonId}
                        onChange={(e) => setDraftLessonId(e.target.value)}
                        className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-[#0f171a] text-sm"
                      >
                        {allLessons.map(({ unitOrder, lesson }) => (
                          <option key={lesson.id} value={lesson.id}>
                            و{unitOrder}: {lesson.title}
                          </option>
                        ))}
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
                </section>

                <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
                    أسئلة بانتظار المراجعة ({reviewQueue.length})
                  </div>
                  {reviewQueue.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      لا توجد مسودات في قائمة المراجعة حالياً.
                    </div>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                      {reviewQueue.map((q) => (
                        <li key={q.id} className="p-5 space-y-3">
                          <div className="text-xs text-slate-500">
                            {q.lessonId} / {q.topicId} · {SOURCE_CLASSIFICATION_LABELS[q.sourceClassification]} · {q.sourcePageRef}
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

            {/* TAB 5: Audit Logs & Learning Events */}
            {tab === 'audit' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 font-display font-bold text-lg text-slate-900 dark:text-white">
                    سجل التدقيق الإداري ({auditLogs.length})
                  </div>
                  {auditLogs.length === 0 ? (
                    <p className="p-6 text-sm text-slate-500">لا توجد إجراءات مسجلة بعد.</p>
                  ) : (
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm max-h-[480px] overflow-y-auto">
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
                    <ul className="divide-y divide-slate-100 dark:divide-slate-800 text-xs sm:text-sm max-h-[480px] overflow-y-auto">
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
        )}
      </main>

      {/* Edit Question Modal */}
      {editingQuestion && adminCurriculum && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-white dark:bg-[#141e22] rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                تعديل سؤال ({editingQuestion.id})
              </h3>
              <button type="button" onClick={() => setEditingQuestion(null)} aria-label="إغلاق">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              <div>
                <label className="block text-xs text-slate-500 mb-1">نص السؤال</label>
                <textarea
                  rows={2}
                  value={editingQuestion.prompt}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, prompt: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">الدرس</label>
                  <select
                    value={editingQuestion.lessonId}
                    onChange={(e) => {
                      const entry = allLessons.find((x) => x.lesson.id === e.target.value);
                      setEditingQuestion({
                        ...editingQuestion,
                        semesterId: entry?.semesterId ?? editingQuestion.semesterId,
                        unitId: entry?.unitId ?? editingQuestion.unitId,
                        lessonId: e.target.value,
                        topicId: entry?.lesson.topics[0]?.id ?? editingQuestion.topicId,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-xs"
                  >
                    {allLessons.map(({ semesterId, unitOrder, lesson }) => (
                      <option key={lesson.id} value={lesson.id}>
                        {semesterId === 'sem2' ? 'ف2' : 'ف1'} · و{unitOrder}: {lesson.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">الموضوع</label>
                  <select
                    value={editingQuestion.topicId}
                    onChange={(e) => setEditingQuestion({ ...editingQuestion, topicId: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-xs"
                  >
                    {(allLessons.find((x) => x.lesson.id === editingQuestion.lessonId)?.lesson.topics ?? []).map(
                      (tp) => (
                        <option key={tp.id} value={tp.id}>{tp.title}</option>
                      )
                    )}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">الصعوبة</label>
                  <select
                    value={editingQuestion.difficulty}
                    onChange={(e) =>
                      setEditingQuestion({ ...editingQuestion, difficulty: e.target.value as Difficulty })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-xs"
                  >
                    {Object.entries(DIFFICULTY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">حالة النشر</label>
                  <select
                    value={editingQuestion.publicationStatus}
                    onChange={(e) =>
                      setEditingQuestion({
                        ...editingQuestion,
                        publicationStatus: e.target.value as Question['publicationStatus'],
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a] text-xs"
                  >
                    <option value="published">منشور</option>
                    <option value="review_queue">قائمة المراجعة</option>
                    <option value="archived">مؤرشف</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">التفسير</label>
                <textarea
                  rows={3}
                  value={editingQuestion.explanation}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, explanation: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0f171a]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingQuestion(null)}
                  className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditedQuestion}
                  className="px-4 py-2 rounded-lg bg-[#134e5e] text-white text-xs font-semibold"
                >
                  حفظ التعديلات
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
