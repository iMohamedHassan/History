/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import type {
  DashboardSummary,
  ExamAttempt,
  PracticeSession,
  PublicQuestion,
  SemesterId,
  UserProfile,
} from '../shared/types';
import { Layout, type AppRoute } from './components/Layout';
import { api, type AuthConfigResponse, type EnrichedCurriculum } from './lib/api';
import { AdminView } from './views/AdminView';
import { AuthView } from './views/AuthView';
import { BookmarksView } from './views/BookmarksView';
import { CurriculumView } from './views/CurriculumView';
import { DashboardView } from './views/DashboardView';
import { ExamsView } from './views/ExamsView';
import { LessonHomeView } from './views/LessonHomeView';
import { MistakesView } from './views/MistakesView';
import { PracticeView } from './views/PracticeView';
import { ProgressView } from './views/ProgressView';
import { QuestionBankView } from './views/QuestionBankView';
import { SettingsView } from './views/SettingsView';
import { SolvedQuestionsView } from './views/SolvedQuestionsView';
import { TopicStudyView } from './views/TopicStudyView';

function checkIsAdminRoute(): boolean {
  return window.location.pathname === '/admin' || window.location.hash.startsWith('#/admin');
}

export default function App() {
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(checkIsAdminRoute);
  const [authConfig, setAuthConfig] = useState<AuthConfigResponse | null>(null);
  const [bootLoading, setBootLoading] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [activeSemesterId, setActiveSemesterId] = useState<SemesterId>('sem1');
  const [activeLessonId, setActiveLessonId] = useState<string>('u1-l1');
  const [activeTopicId, setActiveTopicId] = useState<string>('u1-l1-t1');
  const [solvedFilter, setSolvedFilter] = useState<{
    semesterId?: '' | SemesterId;
    unitId?: string;
    lessonId?: string;
  }>({});

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [curriculum, setCurriculum] = useState<EnrichedCurriculum | null>(null);
  const [activePractice, setActivePractice] = useState<{
    session: PracticeSession;
    sessionLabel?: string;
    questions: PublicQuestion[];
  } | null>(null);
  const [initialExamAttempt, setInitialExamAttempt] = useState<{
    attempt: ExamAttempt;
    questions: PublicQuestion[];
  } | null>(null);

  // User preferences
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [fontScale, setFontScale] = useState(1);
  const [highContrast, setHighContrast] = useState(false);

  // Listen to URL changes for isolated /admin or #/admin route
  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(checkIsAdminRoute());
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  // Sync dark theme & accessibility preferences on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    root.style.setProperty('--app-font-scale', String(fontScale));
    if (highContrast) root.classList.add('contrast-125');
    else root.classList.remove('contrast-125');
  }, [theme, fontScale, highContrast]);

  // Boot: load public auth config only — NO automatic demo login
  useEffect(() => {
    let active = true;
    api
      .authConfig()
      .then((cfg) => {
        if (active) setAuthConfig(cfg);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setBootLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refreshCore = useCallback(async () => {
    const [dash, curr] = await Promise.all([api.getDashboard(), api.getCurriculum()]);
    setSummary(dash);
    setCurriculum(curr.curriculum);
  }, []);

  const handleAuthenticated = async (authedUser: UserProfile) => {
    setUser(authedUser);
    try {
      const [dash, curr, st] = await Promise.all([
        api.getDashboard(),
        api.getCurriculum(),
        api.getSettings(),
      ]);
      setSummary(dash);
      setCurriculum(curr.curriculum);
      setTheme(st.settings.theme);
      setFontScale(st.settings.fontScale);
      setHighContrast(st.settings.highContrast);
      setRoute('dashboard');
    } catch {
      // Keep user signed in even if initial settings call fails
    }
  };

  const handleLogout = async () => {
    await api.logoutStudent();
    setUser(null);
    setSummary(null);
    setCurriculum(null);
    setActivePractice(null);
    setInitialExamAttempt(null);
    setRoute('dashboard');
  };

  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    if (user) {
      api.saveSettings({ theme: nextTheme, fontScale, highContrast }).catch(() => undefined);
    }
  };

  const handleOpenLesson = (lessonId: string) => {
    setActiveLessonId(lessonId);
    setRoute('lesson');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenTopic = (topicId: string) => {
    setActiveTopicId(topicId);
    setRoute('topic');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenSolvedQuestions = (filter: {
    semesterId?: '' | SemesterId;
    unitId?: string;
    lessonId?: string;
  } = {}) => {
    setSolvedFilter(filter);
    setRoute('solved');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleStartPractice = async (opts: {
    semesterId?: SemesterId;
    lessonId?: string;
    topicId?: string;
    mode?: 'lesson' | 'mistakes' | 'revision' | 'bookmarks' | 'topic';
    onlyUnanswered?: boolean;
    sessionLabel?: string;
  }) => {
    try {
      const res = await api.createPracticeSession({
        semesterId: opts.semesterId,
        lessonId: opts.lessonId,
        topicId: opts.topicId,
        mode: opts.mode,
        onlyUnanswered: opts.onlyUnanswered,
      });
      setActivePractice({
        session: res.session,
        questions: res.questions,
        sessionLabel: opts.sessionLabel,
      });
      setRoute('practice');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setRoute(opts.lessonId ? 'lesson' : 'curriculum');
    }
  };

  const handleStartLessonExam = async (lessonId: string, title: string) => {
    try {
      const res = await api.startExam({
        examType: 'lesson',
        lessonIds: [lessonId],
        questionCount: 12,
        durationMinutes: 20,
        title,
        includeEssays: true,
      });
      setInitialExamAttempt(res);
      setRoute('exams');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setRoute('exams');
    }
  };

  const handleStartSemesterExam = async (semesterId: SemesterId, title: string) => {
    try {
      const res = await api.startExam({
        examType: 'semester',
        semesterId,
        questionCount: 18,
        durationMinutes: 30,
        title,
        includeEssays: true,
      });
      setInitialExamAttempt(res);
      setRoute('exams');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setRoute('exams');
    }
  };

  const handlePracticeSingleQuestion = (question: PublicQuestion) => {
    const now = new Date().toISOString();
    const syntheticSession: PracticeSession = {
      id: `single-${question.id}`,
      userId: user?.id ?? 'student',
      lessonId: question.lessonId,
      unitId: question.unitId,
      topicId: question.topicId,
      mode: 'lesson',
      questionIds: [question.id],
      currentIndex: 0,
      answeredIds: [],
      startedAt: now,
      updatedAt: now,
    };
    setActivePractice({ session: syntheticSession, questions: [question] });
    setRoute('practice');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearInitialAttempt = useCallback(() => {
    setInitialExamAttempt(null);
  }, []);

  // Isolated Admin Console Route (/admin or #/admin) — completely outside student Layout
  if (isAdminRoute) {
    return (
      <AdminView
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onExitToApp={() => {
          window.history.pushState({}, '', '/');
          setIsAdminRoute(false);
        }}
      />
    );
  }

  if (bootLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7f8] dark:bg-[#0d1417] text-slate-600 dark:text-slate-300 font-display">
        جارٍ تحميل منصة التاريخ الوطني...
      </div>
    );
  }

  if (!user) {
    return (
      <AuthView
        config={authConfig}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (!curriculum || !summary) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7f8] dark:bg-[#0d1417] text-slate-600 dark:text-slate-300 font-display">
        جارٍ تجهيز المنهج الدراسي...
      </div>
    );
  }

  return (
    <Layout
      currentRoute={route}
      onNavigate={(next) => {
        if (next === 'solved') setSolvedFilter({});
        setRoute(next);
        if (next === 'dashboard' || next === 'curriculum') {
          refreshCore().catch(() => undefined);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
      user={user}
      onLogout={handleLogout}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      openMistakesCount={summary.mistakesOpenCount}
    >
      {route === 'dashboard' && (
        <DashboardView
          onOpenCurriculum={(semesterId) => {
            if (semesterId) setActiveSemesterId(semesterId);
            setRoute('curriculum');
          }}
          onOpenLesson={handleOpenLesson}
          onOpenTopic={handleOpenTopic}
          onStartTopicPractice={(lessonId, topicId, label) =>
            handleStartPractice({ lessonId, topicId, mode: 'topic', sessionLabel: label })
          }
          onOpenMistakes={() => setRoute('mistakes')}
          onOpenExams={() => setRoute('exams')}
          onOpenProgress={() => setRoute('progress')}
        />
      )}

      {route === 'curriculum' && (
        <CurriculumView
          initialSemesterId={activeSemesterId}
          onSelectSemester={setActiveSemesterId}
          onOpenLesson={handleOpenLesson}
          onOpenQuestionBank={() => setRoute('bank')}
          onOpenSolvedQuestions={(semesterId) => handleOpenSolvedQuestions({ semesterId })}
          onStartSemesterExam={handleStartSemesterExam}
        />
      )}

      {route === 'lesson' && (
        <LessonHomeView
          lessonId={activeLessonId}
          onBack={() => setRoute('curriculum')}
          onOpenLesson={handleOpenLesson}
          onOpenTopic={handleOpenTopic}
          onStartTopicPractice={(lessonId, topicId, label) =>
            handleStartPractice({ lessonId, topicId, mode: 'topic', sessionLabel: label })
          }
          onStartLessonPractice={(lessonId, label) =>
            handleStartPractice({ lessonId, mode: 'lesson', sessionLabel: label })
          }
          onOpenSolvedLesson={(semesterId, unitId, lessonId) =>
            handleOpenSolvedQuestions({ semesterId, unitId, lessonId })
          }
          onStartLessonExam={handleStartLessonExam}
        />
      )}

      {route === 'topic' && (
        <TopicStudyView
          topicId={activeTopicId}
          onOpenCurriculum={() => setRoute('curriculum')}
          onOpenLesson={handleOpenLesson}
          onOpenTopic={handleOpenTopic}
          onOpenSolvedLesson={(semesterId, unitId, lessonId) =>
            handleOpenSolvedQuestions({ semesterId, unitId, lessonId })
          }
          onStartTopicPractice={(lessonId, topicId, label) =>
            handleStartPractice({ lessonId, topicId, mode: 'topic', sessionLabel: label })
          }
        />
      )}

      {route === 'practice' && activePractice && (
        <PracticeView
          session={activePractice.session}
          sessionLabel={activePractice.sessionLabel}
          questions={activePractice.questions}
          aiAvailable={summary.aiAvailable}
          onExit={() => {
            if (activePractice.session.topicId) {
              setActiveTopicId(activePractice.session.topicId);
              setRoute('topic');
            } else if (activePractice.session.lessonId) {
              setActiveLessonId(activePractice.session.lessonId);
              setRoute('lesson');
            } else {
              setRoute('dashboard');
            }
          }}
          onBackToTopic={(topicId) => handleOpenTopic(topicId)}
          onRefreshDashboard={() => {
            refreshCore().catch(() => undefined);
          }}
        />
      )}

      {route === 'bank' && (
        <QuestionBankView
          curriculum={curriculum}
          onPracticeQuestion={handlePracticeSingleQuestion}
          onOpenSolvedQuestions={() => handleOpenSolvedQuestions({})}
        />
      )}

      {route === 'solved' && (
        <SolvedQuestionsView
          curriculum={curriculum}
          initialSemesterId={solvedFilter.semesterId}
          initialUnitId={solvedFilter.unitId}
          initialLessonId={solvedFilter.lessonId}
          onStartLessonPractice={(lessonId, label) =>
            handleStartPractice({ lessonId, mode: 'lesson', sessionLabel: label })
          }
          onOpenLesson={handleOpenLesson}
        />
      )}

      {route === 'exams' && (
        <ExamsView
          curriculum={curriculum}
          onRefreshDashboard={() => refreshCore().catch(() => undefined)}
          onOpenLesson={handleOpenLesson}
          onOpenTopic={handleOpenTopic}
          initialAttempt={initialExamAttempt}
          onClearInitialAttempt={handleClearInitialAttempt}
        />
      )}

      {route === 'mistakes' && (
        <MistakesView
          onStartMistakesPractice={(semesterId) => handleStartPractice({ mode: 'mistakes', semesterId })}
          onPracticeSingle={handlePracticeSingleQuestion}
        />
      )}

      {route === 'bookmarks' && (
        <BookmarksView onPracticeQuestion={handlePracticeSingleQuestion} />
      )}

      {route === 'progress' && <ProgressView onOpenTopic={handleOpenTopic} />}

      {route === 'settings' && (
        <SettingsView
          theme={theme}
          fontScale={fontScale}
          highContrast={highContrast}
          storageMode={summary.storageMode}
          aiAvailable={summary.aiAvailable}
          onUpdate={(next) => {
            setTheme(next.theme);
            setFontScale(next.fontScale);
            setHighContrast(next.highContrast);
          }}
        />
      )}
    </Layout>
  );
}
