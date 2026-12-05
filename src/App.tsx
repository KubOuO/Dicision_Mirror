import { useState } from 'react';
import { ApiSettingsModal } from './components/ApiSettingsModal';
import { BaselineWorkspace } from './components/BaselineWorkspace';
import { GuidedWorkspace } from './components/GuidedWorkspace';
import { HistoryView } from './components/HistoryView';
import { HomeView } from './components/HomeView';
import { ReportView } from './components/ReportView';
import { generateDecisionReport } from './services/llmClient';
import type { ApiSettings, DecisionSession, SessionMode } from './types/decision';
import {
  createNewSession,
  deleteSessionById,
  loadApiSettings,
  loadSessions,
  saveApiSettings,
  upsertSession,
} from './utils/storage';

type ViewState = 'home' | 'workspace' | 'report' | 'history';

export function App() {
  const [view, setView] = useState<ViewState>('home');
  const [sessions, setSessions] = useState<DecisionSession[]>(() => loadSessions());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [apiSettings, setApiSettings] = useState<ApiSettings>(() => loadApiSettings());
  const [showSettings, setShowSettings] = useState(false);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [reportError, setReportError] = useState<string | null>(null);

  const activeSession = sessions.find((s) => s.id === activeId) || null;

  const handleStartSession = (prompt: string, mode: SessionMode) => {
    const created = createNewSession(prompt, mode);
    const updatedList = upsertSession(created);
    setSessions(updatedList);
    setActiveId(created.id);
    setView('workspace');
  };

  const handleUpdateActiveSession = (
    updater: (prev: DecisionSession) => DecisionSession
  ) => {
    if (!activeId) return;
    setSessions((prevList) => {
      const target = prevList.find((s) => s.id === activeId);
      if (!target) return prevList;
      const updated = { ...updater(target), updatedAt: Date.now() };
      return upsertSession(updated);
    });
  };

  const handleGenerateReport = async () => {
    if (!activeSession || isGeneratingReport) return;
    setIsGeneratingReport(true);
    setReportError(null);
    try {
      const report = await generateDecisionReport(activeSession, apiSettings);
      handleUpdateActiveSession((prev) => ({
        ...prev,
        currentPhase: 'decision_reflection',
        report,
      }));
      setView('report');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : '產出報告時發生錯誤');
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const handleSaveSettings = (next: ApiSettings) => {
    setApiSettings(next);
    saveApiSettings(next);
    setReportError(null);
  };

  const handleDeleteSession = (id: string) => {
    const nextList = deleteSessionById(id);
    setSessions(nextList);
    if (activeId === id) {
      setActiveId(null);
    }
  };

  return (
    <>
      {view === 'home' && (
        <HomeView
          apiSettings={apiSettings}
          historyCount={sessions.length}
          onStartSession={handleStartSession}
          onOpenHistory={() => setView('history')}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'workspace' && activeSession && activeSession.mode === 'guided' && (
        <GuidedWorkspace
          session={activeSession}
          apiSettings={apiSettings}
          onUpdateSession={handleUpdateActiveSession}
          onGenerateReport={handleGenerateReport}
          isGeneratingReport={isGeneratingReport}
          onBackHome={() => setView('home')}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'workspace' && activeSession && activeSession.mode === 'baseline' && (
        <BaselineWorkspace
          session={activeSession}
          apiSettings={apiSettings}
          onUpdateSession={handleUpdateActiveSession}
          onBackHome={() => setView('home')}
          onOpenSettings={() => setShowSettings(true)}
        />
      )}

      {view === 'report' && activeSession && (
        <ReportView
          session={activeSession}
          isRegenerating={isGeneratingReport}
          onRegenerate={handleGenerateReport}
          onUpdateSession={handleUpdateActiveSession}
          onBackToWorkspace={() => setView('workspace')}
          onGoHome={() => setView('home')}
        />
      )}

      {view === 'history' && (
        <HistoryView
          sessions={sessions}
          onOpenWorkspace={(id) => {
            setActiveId(id);
            setView('workspace');
          }}
          onOpenReport={(id) => {
            setActiveId(id);
            setView('report');
          }}
          onDelete={handleDeleteSession}
          onBackHome={() => setView('home')}
        />
      )}

      {showSettings && (
        <ApiSettingsModal
          settings={apiSettings}
          onSave={handleSaveSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {reportError && (
        <div className="fixed right-4 bottom-4 z-50 flex items-center gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 shadow-lg">
          <span>{reportError}</span>
          <button
            type="button"
            onClick={() => setReportError(null)}
            className="font-semibold hover:underline"
          >
            關閉
          </button>
        </div>
      )}
    </>
  );
}

export default App;
