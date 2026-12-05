import { useState } from 'react';
import { ArrowRight, Compass, History, MessageSquare, Settings } from 'lucide-react';
import { SCENARIO_EXAMPLES } from '../constants/decisionConfig';
import type { ApiSettings, SessionMode } from '../types/decision';

interface HomeViewProps {
  apiSettings: ApiSettings;
  historyCount: number;
  onStartSession: (prompt: string, mode: SessionMode) => void;
  onOpenHistory: () => void;
  onOpenSettings: () => void;
}

export function HomeView({
  apiSettings,
  historyCount,
  onStartSession,
  onOpenHistory,
  onOpenSettings,
}: HomeViewProps) {
  const [prompt, setPrompt] = useState('');
  const [mode, setMode] = useState<SessionMode>('guided');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    onStartSession(prompt.trim(), mode);
  };

  const providerBadge =
    apiSettings.provider === 'demo'
      ? 'Demo 模式'
      : apiSettings.provider === 'gemini'
        ? 'Gemini'
        : 'OpenAI 相容';

  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Compass className="h-4 w-4" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-slate-900">
            Decision Mirror
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <History className="h-3.5 w-3.5" />
            <span>歷史紀錄</span>
            {historyCount > 0 && (
              <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                {historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>{providerBadge}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto flex max-w-3xl flex-col px-6 pt-14 pb-20">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            Think Deeper. Decide Better.
          </h1>
        </div>

        <div className="mb-4 flex justify-center">
          <div className="inline-grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setMode('guided')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition ${
                mode === 'guided'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Compass className="h-3.5 w-3.5 text-blue-600" />
              <span>Decision Mirror 引導模式</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('baseline')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium transition ${
                mode === 'baseline'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5 text-slate-500" />
              <span>一般 AI 對照模式</span>
            </button>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-500/10"
        >
          <textarea
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                handleSubmit(e);
              }
            }}
            placeholder="輸入你正面臨的抉擇情境..."
            className="w-full resize-none border-0 bg-transparent text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          <div className="mt-3 flex items-center justify-end border-t border-slate-100 pt-3">
            <button
              type="submit"
              disabled={!prompt.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <span>開始思考</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </form>

        <div className="mt-8 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {SCENARIO_EXAMPLES.map((item) => (
            <button
              key={item.title}
              type="button"
              onClick={() => setPrompt(item.prompt)}
              className="group rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50"
            >
              <span className="inline-block rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                {item.category}
              </span>
              <p className="mt-2 text-sm font-medium text-slate-800 group-hover:text-slate-950">
                {item.title}
              </p>
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
