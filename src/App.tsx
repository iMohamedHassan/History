/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import type { DashboardSummary, PracticeSession, PublicQuestion } from '../shared/types';
import { Layout, type AppRoute } from './components/Layout';
import { api, type EnrichedCurriculum, type LessonDetailResponse } from './lib/api';
import { AdminView } from './views/AdminView';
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

export default function App() {
  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState<string | null>(null);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [curriculum, setCurriculum] = useState<EnrichedCurriculum | null>(null);
  const [lessonDetail, setLessonDetail] = useState<LessonDetailResponse | null>(null);
  const [activePractice, setActivePractice] = useState<{
    session: PracticeSession;
    questions: PublicQuestion[];
  } | null>(null);

  // User preferences
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [fontScale, setFontScale] = useState(1);
  const [highContrast, setHighContrast] = useState(false);

  // Sync dark theme & font scale on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    root.style.setProperty('--app-font-scale', String(fontScale));
    if (highContrast) root.classList.add('contrast-125');
    else root.classList.remove('contrast-125');
  }, [theme, fontScale, highContrast]);

  const refreshCore = async () => {
    const [dash, curr] = await Promise.all([api.getDashboard(), api.getCurriculum()]);
    setSummary(dash);
    setCurriculum(curr.curriculum);
  };

  useEffect(() => {
    let active = true;
    const boot = async () => {
      try {
        await api.initDemoStudent();
        const [dash, curr, st] = await Promise.all([
          api.getDashboard(),
          api.getCurriculum(),
          api.getSettings(),
        ]);
        if (!active) return;
        setSummary(dash);
        setCurriculum(curr.curriculum);
        setTheme(st.settings.theme);
        setFontScale(st.settings.fontScale);
        setHighContrast(st.settings.highContrast);
      } catch (err) {
        if (active) {
          setBootError(err instanceof Error ? err.message : 'تعذر الاتصال بخادم المنصة.');
        }
      } finally {
        if (active) setBootLoading(false);
      }
    };
    boot();
    return () => {
      active = false;
    };
  }, []);

  const handleOpenLesson = async (lessonId: string) => {
    try {
      const detail = await api.getLesson(lessonId);
      setLessonDetail(detail);
      setRoute('lesson');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setRoute('curriculum');
    }
  };

  const handleStartPractice = async (opts: {
    lessonId?: string;
    topicId?: string;
    mode?: 'lesson' | 'mistakes' | 'revision' | 'bookmarks' | 'topic';
    onlyUnanswered?: boolean;
  }) => {
    try {
      const res = await api.createPracticeSession(opts);
      setActivePractice(res);
      setRoute('practice');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      // Fallback safely to curriculum
      setRoute('curriculum');
    }
  };

  const handlePracticeSingleQuestion = (question: PublicQuestion) => {
    const now = new Date().toISOString();
    const syntheticSession: PracticeSession = {
      id: `single-${question.id}`,
      userId: summary?.user.id ?? 'demo-student-1',
      lessonId: question.lessonId,
      unitId: question.unitId,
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

  const handleContinueLearning = () => {
    if (!summary) {
      handleStartPractice({ lessonId: 'u1-l1', mode: 'lesson' });
      return;
    }
    const rec = summary.recommendedNext;
    if (rec.actionType === 'review_mistakes') {
      handleStartPractice({ mode: 'mistakes' });
    } else if (rec.targetId) {
      handleStartPractice({ lessonId: rec.targetId, mode: 'lesson', onlyUnanswered: true });
    } else {
      handleStartPractice({ lessonId: 'u1-l1', mode: 'lesson' });
    }
  };

  const handleToggleTheme = () => {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    api.saveSettings({ theme: nextTheme, fontScale, highContrast }).catch(() => undefined);
  };

  if (bootLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7f8] dark:bg-[#0d1417] text-slate-600 dark:text-slate-300 font-display">
        جارٍ تحميل منصة التاريخ الوطني...
      </div>
    );
  }

  if (bootError || !summary || !curriculum) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f5f7f8] dark:bg-[#0d1417] p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#141e22] border border-red-200 dark:border-red-900 rounded-2xl p-6 text-center space-y-3">
          <h1 className="font-display font-bold text-xl text-slate-900 dark:text-white">
            تعذر تشغيل المنصة
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300">{bootError ?? 'حدث خطأ غير متوقع.'}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-[#134e5e] text-white text-sm font-semibold"
          >
            إعادة المحاولة
          </button>
        </div>
      </div>
    );
  }

  return (
    <Layout
      currentRoute={route}
      onNavigate={(next) => {
        setRoute(next);
        if (next === 'dashboard' || next === 'curriculum') {
          refreshCore().catch(() => undefined);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }}
      onContinueLearning={handleContinueLearning}
      theme={theme}
      onToggleTheme={handleToggleTheme}
      openMistakesCount={summary.mistakesOpenCount}
    >
      {route === 'dashboard' && (
        <DashboardView
          summary={summary}
          onRecommendedAction={handleContinueLearning}
          onOpenCurriculum={() => setRoute('curriculum')}
          onOpenLesson={handleOpenLesson}
          onStartLessonPractice={(lessonId) => handleStartPractice({ lessonId, mode: 'lesson' })}
          onOpenMistakes={() => setRoute('mistakes')}
          onOpenExams={() => setRoute('exams')}
          onOpenAdminSources={() => setRoute('admin')}
        />
      )}

      {route === 'curriculum' && (
        <CurriculumView
          curriculum={curriculum}
          onOpenLesson={handleOpenLesson}
          onStartPractice={(lessonId) => handleStartPractice({ lessonId, mode: 'lesson' })}
        />
      )}

      {route === 'lesson' && lessonDetail && (
        <LessonHomeView
          data={lessonDetail}
          onBack={() => setRoute('curriculum')}
          onStartPractice={(lessonId, opts) =>
            handleStartPractice({
              lessonId,
              topicId: opts?.topicId,
              onlyUnanswered: opts?.onlyUnanswered,
              mode: opts?.topicId ? 'topic' : 'lesson',
            })
          }
        />
      )}

      {route === 'practice' && activePractice && (
        <PracticeView
          session={activePractice.session}
          questions={activePractice.questions}
          aiAvailable={summary.aiAvailable}
          onExit={() => {
            setRoute(activePractice.session.lessonId ? 'curriculum' : 'dashboard');
          }}
          onRefreshDashboard={() => {
            refreshCore().catch(() => undefined);
          }}
        />
      )}

      {route === 'bank' && (
        <QuestionBankView curriculum={curriculum} onPracticeQuestion={handlePracticeSingleQuestion} />
      )}

      {route === 'exams' && (
        <ExamsView
          curriculum={curriculum}
          onRefreshDashboard={() => refreshCore().catch(() => undefined)}
          onOpenLesson={handleOpenLesson}
        />
      )}

      {route === 'mistakes' && (
        <MistakesView
          onStartMistakesPractice={() => handleStartPractice({ mode: 'mistakes' })}
          onPracticeSingle={handlePracticeSingleQuestion}
        />
      )}

      {route === 'bookmarks' && (
        <BookmarksView onPracticeQuestion={handlePracticeSingleQuestion} />
      )}

      {route === 'progress' && <ProgressView />}

      {route === 'settings' && (
        <SettingsView
          theme={theme}
          fontScale={fontScale}
          highContrast={highContrast}
          madaMode={summary.madaIntegrationMode}
          aiAvailable={summary.aiAvailable}
          onUpdate={(next) => {
            setTheme(next.theme);
            setFontScale(next.fontScale);
            setHighContrast(next.highContrast);
          }}
        />
      )}

      {route === 'admin' && <AdminView curriculum={curriculum} />}
    </Layout>
  );
}
