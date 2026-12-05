import { ArrowLeft, Compass, FileText, MessageSquare, Trash2 } from 'lucide-react';
import type { DecisionSession } from '../types/decision';

interface HistoryViewProps {
  sessions: DecisionSession[];
  onOpenWorkspace: (id: string) => void;
  onOpenReport: (id: string) => void;
  onDelete: (id: string) => void;
  onBackHome: () => void;
}

export function HistoryView({
  sessions,
  onOpenWorkspace,
  onOpenReport,
  onDelete,
  onBackHome,
}: HistoryViewProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackHome}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="返回首頁"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <h1 className="text-sm font-semibold text-slate-900">決策歷史紀錄</h1>
          </div>
          <span className="text-xs text-slate-500">{sessions.length} 筆紀錄</span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {sessions.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
            <p className="text-sm text-slate-500">目前沒有儲存的決策紀錄</p>
            <button
              type="button"
              onClick={onBackHome}
              className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
            >
              建立新決策
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => {
              const statusLabel =
                s.finalDecision.status === 'decided'
                  ? '已決定'
                  : s.finalDecision.status === 'deferred'
                    ? '暫不決定'
                    : '進行中';
              const statusStyle =
                s.finalDecision.status === 'decided'
                  ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                  : s.finalDecision.status === 'deferred'
                    ? 'bg-amber-50 text-amber-700 ring-amber-200'
                    : 'bg-slate-100 text-slate-600 ring-slate-200';

              return (
                <div
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                        {s.mode === 'guided' ? (
                          <Compass className="h-3 w-3 text-blue-600" />
                        ) : (
                          <MessageSquare className="h-3 w-3 text-slate-500" />
                        )}
                        <span>{s.mode === 'guided' ? '引導模式' : '一般 AI 對照'}</span>
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-medium ring-1 ${statusStyle}`}
                      >
                        {statusLabel}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {new Date(s.updatedAt).toLocaleString('zh-TW')}
                      </span>
                    </div>
                    <h2 className="truncate text-sm font-semibold text-slate-900">{s.title}</h2>
                    {s.finalDecision.customDecisionText && (
                      <p className="truncate text-xs text-slate-600">
                        最終選擇：{s.finalDecision.customDecisionText}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenWorkspace(s.id)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      開啟對話
                    </button>
                    {s.mode === 'guided' && s.report && (
                      <button
                        type="button"
                        onClick={() => onOpenReport(s.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>檢視報告</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onDelete(s.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                      aria-label="刪除紀錄"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
