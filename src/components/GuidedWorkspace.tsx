import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileText,
  HelpCircle,
  Loader2,
  PenLine,
  Send,
  Settings,
  ShieldAlert,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import {
  MAX_QUESTIONS_PER_PHASE,
  NEXT_PHASE_MAP,
  PHASES,
  PHASE_MAP,
} from '../constants/decisionConfig';
import { runGuidedTurn } from '../services/llmClient';
import type { UserControlAction } from '../services/prompts';
import type { ApiSettings, DecisionSession, PhaseId } from '../types/decision';
import { mergeGuidedResponseIntoSession } from '../utils/sessionUpdater';
import { uid } from '../utils/storage';
import { McdaPanel } from './McdaPanel';
import { OverviewPanel } from './OverviewPanel';

interface GuidedWorkspaceProps {
  session: DecisionSession;
  apiSettings: ApiSettings;
  onUpdateSession: (updater: (prev: DecisionSession) => DecisionSession) => void;
  onGenerateReport: () => void;
  isGeneratingReport: boolean;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

export function GuidedWorkspace({
  session,
  apiSettings,
  onUpdateSession,
  onGenerateReport,
  isGeneratingReport,
  onBackHome,
  onOpenSettings,
}: GuidedWorkspaceProps) {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<{ text: string; action: UserControlAction } | null>(
    null
  );
  const [rightTab, setRightTab] = useState<'overview' | 'analysis'>('overview');
  const [mobilePane, setMobilePane] = useState<'chat' | 'panel'>('chat');
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [customFocused, setCustomFocused] = useState(false);
  const [streamingQuestion, setStreamingQuestion] = useState('');

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const initialTriggeredRef = useRef<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session.messages.length, isLoading, streamingQuestion]);

  // Auto-switch right panel to Analysis when entering phase 4 or 5
  useEffect(() => {
    if (
      session.currentPhase === 'holistic_analysis' ||
      session.currentPhase === 'rational_evaluation'
    ) {
      setRightTab('analysis');
    }
  }, [session.currentPhase]);

  const executeTurn = async (
    latestSession: DecisionSession,
    userText: string,
    action: UserControlAction
  ) => {
    setIsLoading(true);
    setError(null);
    setStreamingQuestion('');
    setSelectedOptions([]);
    setCustomFocused(false);
    setLastAction({ text: userText, action });
    try {
      const res = await runGuidedTurn(latestSession, apiSettings, userText, action, (partial) => {
        setStreamingQuestion(partial);
      });
      onUpdateSession((prev) => {
        const merged = mergeGuidedResponseIntoSession(prev, res);
        const assistantMsg = {
          id: uid('msg'),
          role: 'assistant' as const,
          content: res.question,
          timestamp: Date.now(),
          phase: res.phase || prev.currentPhase,
          aiRole: res.role,
          framework: res.framework,
          questionPurpose: res.questionPurpose,
          questionOptions: res.questionOptions,
          allowMultiple: res.allowMultiple,
          phaseSuggestion:
            res.phaseReadyToAdvance && res.suggestedNextPhase
              ? {
                  summary: res.phaseSummary || '',
                  nextPhase: res.suggestedNextPhase,
                }
              : undefined,
        };
        return {
          ...merged,
          messages: [...merged.messages, assistantMsg],
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : '呼叫 AI 時發生錯誤');
    } finally {
      setIsLoading(false);
      setStreamingQuestion('');
    }
  };

  // Trigger first AI question if session has only the initial user message
  useEffect(() => {
    if (
      session.messages.length === 1 &&
      session.messages[0].role === 'user' &&
      initialTriggeredRef.current !== session.id
    ) {
      initialTriggeredRef.current = session.id;
      void executeTurn(session, session.messages[0].content, 'normal');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  const countPhaseQuestions = (targetSession: DecisionSession, phase: PhaseId) =>
    targetSession.messages.filter((m) => m.role === 'assistant' && m.phase === phase).length;

  const askedInCurrentPhase = countPhaseQuestions(session, session.currentPhase);
  const reachedPhaseCap = askedInCurrentPhase >= MAX_QUESTIONS_PER_PHASE;

  const sendUserText = (text: string) => {
    const clean = text.trim();
    if (!clean || isLoading) return;
    setInput('');
    setSelectedOptions([]);
    setCustomFocused(false);

    if (reachedPhaseCap) {
      const nextPhase = NEXT_PHASE_MAP[session.currentPhase];
      if (nextPhase) {
        const userMsg = {
          id: uid('msg'),
          role: 'user' as const,
          content: clean,
          timestamp: Date.now(),
          phase: session.currentPhase,
        };
        const nextSession: DecisionSession = {
          ...session,
          currentPhase: nextPhase,
          messages: [...session.messages, userMsg],
        };
        onUpdateSession(() => nextSession);
        void executeTurn(nextSession, clean, 'normal');
      } else {
        const userMsg = {
          id: uid('msg'),
          role: 'user' as const,
          content: clean,
          timestamp: Date.now(),
          phase: session.currentPhase,
        };
        const closingMsg = {
          id: uid('msg'),
          role: 'assistant' as const,
          content: '所有階段的關鍵提問已完成。請點擊右上角「產出報告」檢視完整分析並確認你的最終決定。',
          timestamp: Date.now(),
          aiRole: 'Synthesizer' as const,
          framework: '決策整合',
        };
        onUpdateSession((prev) => ({
          ...prev,
          messages: [...prev.messages, userMsg, closingMsg],
        }));
      }
      return;
    }

    const userMsg = {
      id: uid('msg'),
      role: 'user' as const,
      content: clean,
      timestamp: Date.now(),
      phase: session.currentPhase,
    };
    const nextSession: DecisionSession = {
      ...session,
      messages: [...session.messages, userMsg],
    };
    onUpdateSession(() => nextSession);
    void executeTurn(nextSession, clean, 'normal');
  };

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (isLoading) return;
    const typed = input.trim();
    if (selectedOptions.length > 0 && typed) {
      sendUserText(`${selectedOptions.join('、')}；補充：${typed}`);
      return;
    }
    if (selectedOptions.length > 0) {
      sendUserText(selectedOptions.join('、'));
      return;
    }
    if (typed) {
      sendUserText(typed);
    }
  };

  const handleFocusOtherInput = () => {
    setCustomFocused(true);
    textareaRef.current?.focus();
  };

  const handleToggleOption = (opt: string) => {
    setSelectedOptions((prev) =>
      prev.includes(opt) ? prev.filter((item) => item !== opt) : [...prev, opt]
    );
  };

  const handleControlAction = (action: UserControlAction, label: string) => {
    if (isLoading) return;
    if (reachedPhaseCap) {
      if (action === 'skip') {
        const nextPhase = NEXT_PHASE_MAP[session.currentPhase];
        if (nextPhase) {
          handleJumpPhase(nextPhase);
        }
      }
      return;
    }
    const userMsg = {
      id: uid('msg'),
      role: 'user' as const,
      content: label,
      timestamp: Date.now(),
      phase: session.currentPhase,
      skipped: action === 'skip',
    };
    const nextSession: DecisionSession = {
      ...session,
      messages: [...session.messages, userMsg],
    };
    onUpdateSession(() => nextSession);
    void executeTurn(nextSession, label, action);
  };

  const handleJumpPhase = (phaseId: PhaseId) => {
    if (phaseId === session.currentPhase) return;
    const targetMeta = PHASE_MAP[phaseId];
    const targetCount = countPhaseQuestions(session, phaseId);
    if (targetCount >= MAX_QUESTIONS_PER_PHASE) {
      onUpdateSession((prev) => ({
        ...prev,
        currentPhase: phaseId,
      }));
      return;
    }
    const transitionMsg = {
      id: uid('msg'),
      role: 'user' as const,
      content: `進入階段 ${targetMeta.step}：${targetMeta.label}`,
      timestamp: Date.now(),
      phase: phaseId,
    };
    const nextSession: DecisionSession = {
      ...session,
      currentPhase: phaseId,
      messages: [...session.messages, transitionMsg],
    };
    onUpdateSession(() => nextSession);
    void executeTurn(nextSession, transitionMsg.content, 'normal');
  };

  return (
    <div className="flex h-screen flex-col bg-slate-50 text-slate-900">
      {/* Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={onBackHome}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="返回首頁"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <input
            type="text"
            value={session.title}
            onChange={(e) =>
              onUpdateSession((prev) => ({ ...prev, title: e.target.value }))
            }
            className="min-w-0 max-w-[220px] truncate rounded border border-transparent px-1.5 py-0.5 text-sm font-semibold text-slate-900 outline-none focus:border-slate-200 focus:bg-slate-50"
          />
        </div>

        {/* 6-Phase Interactive Stepper */}
        <nav className="hidden items-center gap-1 xl:flex">
          {PHASES.map((phase) => {
            const isActive = session.currentPhase === phase.id;
            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => handleJumpPhase(phase.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  isActive
                    ? `${phase.badgeClass} border shadow-2xs`
                    : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isActive ? phase.dotClass : 'bg-slate-300'
                  }`}
                />
                <span>
                  {phase.step}. {phase.label}
                  {isActive && (
                    <span className="ml-1 opacity-75 tabular-nums">
                      {askedInCurrentPhase}/{MAX_QUESTIONS_PER_PHASE}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            aria-label="API 設定"
          >
            <Settings className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onGenerateReport}
            disabled={isGeneratingReport}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:bg-slate-400"
          >
            {isGeneratingReport ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileText className="h-3.5 w-3.5" />
            )}
            <span>產出報告</span>
          </button>
        </div>
      </header>

      {/* Mobile Pane Toggle */}
      <div className="flex border-b border-slate-200 bg-white px-4 py-1.5 lg:hidden">
        <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-slate-100 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMobilePane('chat')}
            className={`rounded-md py-1 font-medium ${
              mobilePane === 'chat' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            決策對話
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('panel')}
            className={`rounded-md py-1 font-medium ${
              mobilePane === 'panel' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
            }`}
          >
            共構面板
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1.15fr_1fr]">
        {/* Left: Conversation */}
        <section
          className={`flex min-h-0 flex-col border-r border-slate-200 bg-white ${
            mobilePane === 'chat' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {/* Compact Phase Selector for medium screens */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-100 px-4 py-2 xl:hidden">
            {PHASES.map((phase) => (
              <button
                key={phase.id}
                type="button"
                onClick={() => handleJumpPhase(phase.id)}
                className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                  session.currentPhase === phase.id
                    ? `${phase.badgeClass} border`
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {phase.step}.{phase.label}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-6">
            {session.messages.map((msg, msgIdx) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex justify-end">
                    <div
                      className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        msg.skipped
                          ? 'border border-slate-200 bg-slate-50 text-slate-500 italic'
                          : 'bg-slate-900 text-white'
                      }`}
                    >
                      {msg.content}
                    </div>
                  </div>
                );
              }

              const isLatestMessage = msgIdx === session.messages.length - 1;
              const phaseMeta = msg.phase ? PHASE_MAP[msg.phase] : PHASE_MAP[session.currentPhase];
              return (
                <div key={msg.id} className="max-w-[90%] space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${phaseMeta.badgeClass}`}
                    >
                      {phaseMeta.label}
                    </span>
                    {msg.aiRole && (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {msg.aiRole}
                      </span>
                    )}
                    {msg.framework && (
                      <span className="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] text-slate-500 ring-1 ring-slate-200">
                        {msg.framework}
                      </span>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-sm leading-relaxed text-slate-900">
                    <p className="whitespace-pre-wrap">{msg.content}</p>
                    {msg.questionPurpose && (
                      <div className="mt-2.5 border-t border-slate-200/70 pt-2 text-xs text-slate-500">
                        提問目的：{msg.questionPurpose}
                      </div>
                    )}
                  </div>

                  {isLatestMessage && !isLoading && (msg.questionOptions?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {msg.questionOptions!.map((opt) => {
                        const isSelected = selectedOptions.includes(opt);
                        if (msg.allowMultiple) {
                          return (
                            <button
                              key={opt}
                              type="button"
                              onClick={() => handleToggleOption(opt)}
                              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-left text-xs font-medium transition ${
                                isSelected
                                  ? 'border-slate-900 bg-slate-900 text-white'
                                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                              }`}
                            >
                              {isSelected && <Check className="h-3 w-3 shrink-0" />}
                              <span>{opt}</span>
                            </button>
                          );
                        }
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => sendUserText(opt)}
                            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50/60 hover:text-blue-800"
                          >
                            {opt}
                          </button>
                        );
                      })}

                      <button
                        type="button"
                        onClick={handleFocusOtherInput}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                          customFocused
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-dashed border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:text-slate-900'
                        }`}
                      >
                        <PenLine className="h-3 w-3" />
                        <span>其他（自行輸入）</span>
                      </button>

                      {msg.allowMultiple && selectedOptions.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleSend()}
                          className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                        >
                          <span>送出所選 ({selectedOptions.length})</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  )}

                  {msg.phaseSuggestion && (
                    <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 text-xs text-slate-800">
                      {msg.phaseSuggestion.summary && (
                        <p className="mb-2 leading-relaxed">{msg.phaseSuggestion.summary}</p>
                      )}
                      <button
                        type="button"
                        onClick={() => handleJumpPhase(msg.phaseSuggestion!.nextPhase)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                      >
                        <span>
                          進入下一階段：{PHASE_MAP[msg.phaseSuggestion.nextPhase].label}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              streamingQuestion ? (
                <div className="max-w-[90%] space-y-2">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${PHASE_MAP[session.currentPhase].badgeClass}`}
                    >
                      {PHASE_MAP[session.currentPhase].label}
                    </span>
                    <Loader2 className="h-3 w-3 animate-spin text-slate-400" />
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3.5 text-sm leading-relaxed text-slate-900">
                    <p className="whitespace-pre-wrap">{streamingQuestion}</p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>思考下一個關鍵提問...</span>
                </div>
              )
            )}

            {error && (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
                <span>{error}</span>
                {lastAction && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => void executeTurn(session, lastAction.text, lastAction.action)}
                    className="shrink-0 rounded-md bg-white px-2.5 py-1 font-medium text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                  >
                    重試
                  </button>
                )}
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* HAII Control Actions + Composer */}
          <div className="border-t border-slate-200 bg-white px-4 py-3">
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                disabled={isLoading || (reachedPhaseCap && !NEXT_PHASE_MAP[session.currentPhase])}
                onClick={() => handleControlAction('skip', '跳過這個問題')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                <SkipForward className="h-3 w-3" />
                <span>跳過問題</span>
              </button>
              <button
                type="button"
                disabled={isLoading || reachedPhaseCap}
                onClick={() => handleControlAction('why', '為什麼問這個問題？')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                <HelpCircle className="h-3 w-3" />
                <span>為什麼這樣問</span>
              </button>
              <button
                type="button"
                disabled={isLoading || reachedPhaseCap}
                onClick={() => handleControlAction('devils_advocate', '請提出反方觀點')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                <ShieldAlert className="h-3 w-3" />
                <span>反方觀點</span>
              </button>
              <button
                type="button"
                disabled={isLoading || reachedPhaseCap}
                onClick={() => handleControlAction('summarize', '請整理目前階段摘要')}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                <Sparkles className="h-3 w-3" />
                <span>階段摘要</span>
              </button>
            </div>

            <form onSubmit={handleSend} className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                rows={2}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder={
                  customFocused
                    ? '輸入你的自訂回答...'
                    : '輸入你的想法或補充條件...'
                }
                className={`flex-1 resize-none rounded-xl border px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white ${
                  customFocused
                    ? 'border-blue-500 bg-white ring-2 ring-blue-500/15'
                    : 'border-slate-200 bg-slate-50/50'
                }`}
              />
              <button
                type="submit"
                disabled={(!input.trim() && selectedOptions.length === 0) || isLoading}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-300"
                aria-label="送出"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </section>

        {/* Right: Co-construction Panel */}
        <section
          className={`min-h-0 flex-col bg-slate-50/70 ${
            mobilePane === 'panel' ? 'flex' : 'hidden lg:flex'
          }`}
        >
          <div className="flex shrink-0 items-center gap-1 border-b border-slate-200 bg-white px-5 py-2">
            <button
              type="button"
              onClick={() => setRightTab('overview')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                rightTab === 'overview'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Overview
            </button>
            <button
              type="button"
              onClick={() => setRightTab('analysis')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                rightTab === 'analysis'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Analysis / MCDA
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto">
            {rightTab === 'overview' ? (
              <OverviewPanel session={session} onChange={onUpdateSession} />
            ) : (
              <McdaPanel session={session} onChange={onUpdateSession} />
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
