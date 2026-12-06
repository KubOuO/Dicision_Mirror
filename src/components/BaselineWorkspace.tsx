import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Send, Settings } from 'lucide-react';
import { runBaselineTurn } from '../services/llmClient';
import type { ApiSettings, DecisionSession } from '../types/decision';
import { uid } from '../utils/storage';

interface BaselineWorkspaceProps {
  session: DecisionSession;
  apiSettings: ApiSettings;
  onUpdateSession: (updater: (prev: DecisionSession) => DecisionSession) => void;
  onBackHome: () => void;
  onOpenSettings: () => void;
}

export function BaselineWorkspace({
  session,
  apiSettings,
  onUpdateSession,
  onBackHome,
  onOpenSettings,
}: BaselineWorkspaceProps) {
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastText, setLastText] = useState<string | null>(null);
  const [streamingReply, setStreamingReply] = useState('');
  const [showDecisionBox, setShowDecisionBox] = useState(false);
  const [decisionText, setDecisionText] = useState(session.finalDecision.customDecisionText);

  const bottomRef = useRef<HTMLDivElement>(null);
  const initialTriggeredRef = useRef<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [session.messages.length, isLoading, streamingReply]);

  const executeBaseline = async (latestSession: DecisionSession, userText: string) => {
    setIsLoading(true);
    setError(null);
    setStreamingReply('');
    setLastText(userText);
    try {
      const reply = await runBaselineTurn(latestSession, apiSettings, userText, (partial) => {
        setStreamingReply(partial);
      });
      onUpdateSession((prev) => ({
        ...prev,
        messages: [
          ...prev.messages,
          {
            id: uid('msg'),
            role: 'assistant',
            content: reply,
            timestamp: Date.now(),
          },
        ],
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : '呼叫 AI 時發生錯誤');
    } finally {
      setIsLoading(false);
      setStreamingReply('');
    }
  };

  useEffect(() => {
    if (
      session.messages.length === 1 &&
      session.messages[0].role === 'user' &&
      initialTriggeredRef.current !== session.id
    ) {
      initialTriggeredRef.current = session.id;
      void executeBaseline(session, session.messages[0].content);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.id]);

  const handleSend = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim() || isLoading) return;
    const text = input.trim();
    setInput('');
    const userMsg = {
      id: uid('msg'),
      role: 'user' as const,
      content: text,
      timestamp: Date.now(),
    };
    const nextSession: DecisionSession = {
      ...session,
      messages: [...session.messages, userMsg],
    };
    onUpdateSession(() => nextSession);
    void executeBaseline(nextSession, text);
  };

  const handleSaveDecision = (status: 'decided' | 'deferred') => {
    onUpdateSession((prev) => ({
      ...prev,
      finalDecision: {
        status,
        customDecisionText:
          status === 'deferred' ? '暫不決定' : decisionText.trim() || '已做決定',
        rationale: prev.finalDecision.rationale,
        decidedAt: Date.now(),
      },
    }));
    setShowDecisionBox(false);
  };

  return (
    <div className="flex h-screen flex-col bg-white text-slate-900">
      <header className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackHome}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="返回首頁"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="truncate text-sm font-semibold text-slate-900">{session.title}</span>
          <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
            一般 AI 對照模式
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowDecisionBox((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
              session.finalDecision.status === 'decided'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>
              {session.finalDecision.status === 'decided' ? '已標記決定' : '標記最終決定'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
            aria-label="API 設定"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {showDecisionBox && (
        <div className="border-b border-slate-200 bg-slate-50 px-5 py-3">
          <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2">
            <input
              type="text"
              value={decisionText}
              onChange={(e) => setDecisionText(e.target.value)}
              placeholder="輸入你最終的決定..."
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs outline-none focus:border-blue-500"
            />
            <button
              type="button"
              onClick={() => handleSaveDecision('decided')}
              className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              確認決定
            </button>
            <button
              type="button"
              onClick={() => handleSaveDecision('deferred')}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
            >
              暫不決定
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-6">
          {session.messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-slate-50 text-slate-900'
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}

          {isLoading && (
            streamingReply ? (
              <div className="flex justify-start">
                <div className="max-w-[85%] rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap text-slate-900">
                  {streamingReply}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>回覆生成中...</span>
              </div>
            )
          )}

          {error && (
            <div className="flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
              <span>{error}</span>
              {lastText !== null && (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => void executeBaseline(session, lastText)}
                  className="shrink-0 rounded-md bg-white px-2.5 py-1 font-medium text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                >
                  重試
                </button>
              )}
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSend} className="border-t border-slate-200 px-5 py-3">
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="繼續提問..."
              className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white hover:bg-slate-800 disabled:bg-slate-300"
              aria-label="送出"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
