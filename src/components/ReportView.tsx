import { useState } from 'react';
import { ArrowLeft, Check, Copy, Loader2, RefreshCw } from 'lucide-react';
import { EPISTEMIC_META } from '../constants/decisionConfig';
import type { DecisionSession } from '../types/decision';
import { formatReportAsMarkdown } from '../utils/reportMarkdown';

interface ReportViewProps {
  session: DecisionSession;
  isRegenerating: boolean;
  onRegenerate: () => void;
  onUpdateSession: (updater: (prev: DecisionSession) => DecisionSession) => void;
  onBackToWorkspace: () => void;
  onGoHome: () => void;
}

export function ReportView({
  session,
  isRegenerating,
  onRegenerate,
  onUpdateSession,
  onBackToWorkspace,
  onGoHome,
}: ReportViewProps) {
  const [copied, setCopied] = useState(false);
  const [selectedOptionId, setSelectedOptionId] = useState<string>(
    session.finalDecision.chosenOptionId || ''
  );
  const [customText, setCustomText] = useState<string>(
    session.finalDecision.customDecisionText || ''
  );
  const [rationale, setRationale] = useState<string>(
    session.finalDecision.rationale || ''
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const report = session.report;

  const handleCopyMarkdown = async () => {
    const md = formatReportAsMarkdown(session);
    if (!md) return;
    await navigator.clipboard.writeText(md);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConfirmDecision = (status: 'decided' | 'deferred') => {
    const chosenTitle =
      session.options.find((o) => o.id === selectedOptionId)?.title || '';
    onUpdateSession((prev) => ({
      ...prev,
      finalDecision: {
        status,
        chosenOptionId: status === 'decided' ? selectedOptionId || undefined : undefined,
        customDecisionText:
          status === 'deferred'
            ? '暫不決定（保留驗證空間）'
            : customText.trim() || chosenTitle || '已確認最終決定',
        rationale: rationale.trim(),
        decidedAt: Date.now(),
      },
    }));
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  if (!report) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <button
          type="button"
          onClick={onBackToWorkspace}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white"
        >
          返回對話
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/95 px-6 py-3 backdrop-blur-xs">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToWorkspace}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>返回對話</span>
            </button>
            <span className="text-sm font-semibold text-slate-900">決策分析報告</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRegenerate}
              disabled={isRegenerating}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {isRegenerating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>更新報告</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? '已複製 Markdown' : '複製 Markdown'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-5 px-6 py-8">
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h1 className="text-xl font-semibold text-slate-900">{session.title}</h1>
          <div className="mt-1 text-xs text-slate-400">
            {new Date(report.generatedAt).toLocaleString('zh-TW')}
          </div>
        </div>

        {/* 1. Problem Definition */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">1. Problem Definition</h2>
          <p className="text-sm leading-relaxed text-slate-700">{report.problemDefinition}</p>
        </section>

        {/* 2. Personal Values */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">2. Personal Values</h2>
          <div className="flex flex-wrap gap-2">
            {report.personalValues.map((val, i) => (
              <span
                key={i}
                className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-1 text-xs font-medium text-violet-800"
              >
                {val}
              </span>
            ))}
          </div>
        </section>

        {/* 3. Key Assumptions */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">
            3. Key Assumptions & Unknowns
          </h2>
          <ul className="space-y-2">
            {report.keyAssumptions.map((item, i) => {
              const meta = EPISTEMIC_META[item.kind] || EPISTEMIC_META.assumption;
              return (
                <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <span
                    className={`mt-0.5 shrink-0 rounded border px-1.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                  >
                    {meta.label}
                  </span>
                  <span>{item.text}</span>
                </li>
              );
            })}
          </ul>
        </section>

        {/* 4. Alternative Options */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">4. Alternative Options</h2>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {report.alternativeOptions.map((opt, i) => (
              <div
                key={i}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 px-4 py-3"
              >
                <span className="text-sm font-medium text-slate-800">{opt.title}</span>
                <span className="rounded bg-white px-2 py-0.5 text-[11px] text-slate-500 ring-1 ring-slate-200">
                  {opt.origin}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* 5. Risk & Opportunity Analysis */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">
            5. Risk & Opportunity Analysis
          </h2>
          <div className="space-y-4">
            {report.riskOpportunityAnalysis.map((r, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-100 bg-slate-50/60 p-4 text-xs"
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">{r.optionTitle}</span>
                  <span className="rounded bg-white px-2 py-0.5 font-medium text-slate-600 ring-1 ring-slate-200">
                    可逆性：{r.reversibility}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <div className="mb-1 font-medium text-emerald-700">優勢與機會</div>
                    <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                      {r.opportunities.map((o, idx) => (
                        <li key={idx}>{o}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <div className="mb-1 font-medium text-rose-700">風險與機會成本</div>
                    <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                      {r.risks.map((k, idx) => (
                        <li key={idx}>{k}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-200/70 pt-2.5 text-slate-600 sm:grid-cols-2">
                  <div>短期：{r.shortTerm}</div>
                  <div>長期：{r.longTerm}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 6. Decision Matrix */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">6. Decision Matrix</h2>
          <p className="text-sm leading-relaxed text-slate-700">{report.decisionMatrixSummary}</p>
        </section>

        {/* 7. AI Recommendation */}
        <section className="rounded-2xl border border-blue-200 bg-blue-50/35 p-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">7. AI Recommendation</h2>
            <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-medium text-blue-800">
              AI 參考觀點（非最終決定）
            </span>
          </div>
          <p className="mb-4 text-sm leading-relaxed text-slate-800">
            {report.aiRecommendation.conditionalAdvice}
          </p>
          <div className="grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
            <div>
              <div className="mb-1 font-semibold text-emerald-700">支持理由</div>
              <ul className="list-disc space-y-1 pl-4 text-slate-700">
                {report.aiRecommendation.reasonsFor.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <div className="mb-1 font-semibold text-amber-700">反對／保留理由</div>
              <ul className="list-disc space-y-1 pl-4 text-slate-700">
                {report.aiRecommendation.reasonsAgainst.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
          {report.aiRecommendation.uncertainties.length > 0 && (
            <div className="mt-4 border-t border-blue-200/60 pt-3 text-xs text-slate-600">
              <span className="font-medium text-slate-800">關鍵不確定性：</span>
              {report.aiRecommendation.uncertainties.join('；')}
            </div>
          )}
        </section>

        {/* 8. Action Plan */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="mb-3 text-sm font-semibold text-slate-900">8. Action Plan</h2>
          <div className="space-y-3 text-sm text-slate-700">
            <ul className="list-disc space-y-1 pl-5">
              {report.actionPlan.nextSteps.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ul>
            {report.actionPlan.infoToVerify.length > 0 && (
              <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <span className="font-medium text-slate-800">待查證資訊：</span>
                {report.actionPlan.infoToVerify.join('；')}
              </div>
            )}
            <div className="text-xs text-slate-500">
              <span className="font-medium text-slate-700">重新評估條件：</span>
              {report.actionPlan.revisitCondition}
            </div>
          </div>
        </section>

        {/* 9. User's Final Decision */}
        <section className="rounded-2xl border-2 border-slate-900 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">9. User&apos;s Final Decision</h2>
            {session.finalDecision.status !== 'undecided' && (
              <span className="rounded-md bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200">
                {session.finalDecision.status === 'decided' ? '已確認決定' : '暫不決定'}
              </span>
            )}
          </div>

          {session.options.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {session.options.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setSelectedOptionId(opt.id);
                    setCustomText(opt.title);
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                    selectedOptionId === opt.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {opt.title}
                </button>
              ))}
            </div>
          )}

          <div className="space-y-3">
            <input
              type="text"
              value={customText}
              onChange={(e) => {
                setCustomText(e.target.value);
                setSelectedOptionId('');
              }}
              placeholder="輸入或微調你的最終決定..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
            />
            <textarea
              rows={2}
              value={rationale}
              onChange={(e) => setRationale(e.target.value)}
              placeholder="補充你的選擇理由或保留條件（選填）..."
              className="w-full resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-blue-500"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleConfirmDecision('decided')}
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                >
                  確認最終決定
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmDecision('deferred')}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  暫不決定
                </button>
                {savedNotice && (
                  <span className="text-xs font-medium text-emerald-600">已儲存至紀錄</span>
                )}
              </div>

              <button
                type="button"
                onClick={onGoHome}
                className="text-xs font-medium text-slate-500 hover:text-slate-800"
              >
                返回首頁
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
