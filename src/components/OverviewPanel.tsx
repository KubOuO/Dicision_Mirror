import { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { EPISTEMIC_META } from '../constants/decisionConfig';
import type { DecisionSession, EpistemicKind } from '../types/decision';
import { uid } from '../utils/storage';

interface OverviewPanelProps {
  session: DecisionSession;
  onChange: (updater: (prev: DecisionSession) => DecisionSession) => void;
}

export function OverviewPanel({ session, onChange }: OverviewPanelProps) {
  const [newValueText, setNewValueText] = useState('');
  const [newOptionText, setNewOptionText] = useState('');
  const [newEpiText, setNewEpiText] = useState('');
  const [newEpiKind, setNewEpiKind] = useState<EpistemicKind>('fact');
  const [epiFilter, setEpiFilter] = useState<EpistemicKind | 'all'>('all');

  const handleAddValue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newValueText.trim()) return;
    onChange((prev) => ({
      ...prev,
      values: [
        ...prev.values,
        {
          id: uid('val'),
          label: newValueText.trim(),
          priority: 'core',
          confirmed: true,
          source: 'user',
        },
      ],
    }));
    setNewValueText('');
  };

  const handleAddOption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOptionText.trim()) return;
    onChange((prev) => ({
      ...prev,
      options: [
        ...prev.options,
        {
          id: uid('opt'),
          title: newOptionText.trim(),
          pros: [],
          cons: [],
          shortTermImpact: '',
          longTermImpact: '',
          reversibility: 'unknown',
          worstCase: '',
          confirmed: true,
          source: 'user',
        },
      ],
    }));
    setNewOptionText('');
  };

  const handleAddEpistemic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEpiText.trim()) return;
    onChange((prev) => ({
      ...prev,
      epistemicItems: [
        ...prev.epistemicItems,
        {
          id: uid('epi'),
          text: newEpiText.trim(),
          kind: newEpiKind,
          confirmed: true,
          source: 'user',
        },
      ],
    }));
    setNewEpiText('');
  };

  const filteredEpistemic =
    epiFilter === 'all'
      ? session.epistemicItems
      : session.epistemicItems.filter((item) => item.kind === epiFilter);

  return (
    <div className="space-y-6 p-5">
      {/* Problem Definition */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-900">問題定義</h3>
          <button
            type="button"
            onClick={() =>
              onChange((prev) => ({ ...prev, problemConfirmed: !prev.problemConfirmed }))
            }
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
              session.problemConfirmed
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Check className="h-3 w-3" />
            <span>{session.problemConfirmed ? '已確認' : '確認'}</span>
          </button>
        </div>
        <textarea
          rows={2}
          value={session.problemStatement}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, problemStatement: e.target.value }))
          }
          placeholder="尚未整理問題定義，對話後將自動更新或可直接輸入"
          className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-500 focus:bg-white"
        />
      </section>

      {/* Minerva 4 Elements */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-xs font-semibold text-slate-900">Minerva 問題拆解</h3>
          <span className="text-[11px] text-slate-400">參考框架</span>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(
            [
              ['currentState', '現況'],
              ['goal', '目標'],
              ['obstacles', '障礙'],
              ['constraints', '不可妥協限制'],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="rounded-lg border border-slate-100 bg-slate-50/60 p-2.5">
              <div className="mb-1 text-[11px] font-medium text-slate-500">{label}</div>
              <textarea
                rows={2}
                value={session.minerva[key]}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    minerva: { ...prev.minerva, [key]: e.target.value },
                  }))
                }
                placeholder="—"
                className="w-full resize-none bg-transparent text-xs leading-relaxed text-slate-800 outline-none placeholder:text-slate-300"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Personal Values */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold text-slate-900">個人價值觀與底線</h3>
        <div className="space-y-2">
          {session.values.map((val) => (
            <div
              key={val.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
            >
              <input
                type="text"
                value={val.label}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    values: prev.values.map((v) =>
                      v.id === val.id ? { ...v, label: e.target.value } : v
                    ),
                  }))
                }
                className="min-w-0 flex-1 bg-transparent text-xs font-medium text-slate-800 outline-none"
              />
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      values: prev.values.map((v) =>
                        v.id === val.id ? { ...v, nonNegotiable: !v.nonNegotiable } : v
                      ),
                    }))
                  }
                  className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                    val.nonNegotiable
                      ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                  }`}
                >
                  底線
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      values: prev.values.map((v) =>
                        v.id === val.id ? { ...v, confirmed: !v.confirmed } : v
                      ),
                    }))
                  }
                  className={`rounded p-1 ${
                    val.confirmed
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'text-slate-400 hover:bg-slate-200'
                  }`}
                  aria-label="確認價值觀"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      values: prev.values.filter((v) => v.id !== val.id),
                    }))
                  }
                  className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600"
                  aria-label="刪除價值觀"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={handleAddValue} className="mt-2.5 flex gap-1.5">
          <input
            type="text"
            value={newValueText}
            onChange={(e) => setNewValueText(e.target.value)}
            placeholder="新增重視的價值..."
            className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>
      </section>

      {/* Options */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold text-slate-900">比較方案</h3>
        <div className="space-y-2">
          {session.options.map((opt) => (
            <div
              key={opt.id}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/60 px-3 py-2"
            >
              <input
                type="text"
                value={opt.title}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    options: prev.options.map((o) =>
                      o.id === opt.id ? { ...o, title: e.target.value } : o
                    ),
                  }))
                }
                className="min-w-0 flex-1 bg-transparent text-xs font-medium text-slate-800 outline-none"
              />
              <div className="flex shrink-0 items-center gap-1.5">
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] text-slate-500 ring-1 ring-slate-200">
                  {opt.source === 'user' ? '自訂' : 'AI'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      options: prev.options.map((o) =>
                        o.id === opt.id ? { ...o, confirmed: !o.confirmed } : o
                      ),
                    }))
                  }
                  className={`rounded p-1 ${
                    opt.confirmed
                      ? 'bg-emerald-50 text-emerald-600'
                      : 'text-slate-400 hover:bg-slate-200'
                  }`}
                  aria-label="確認方案"
                >
                  <Check className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      options: prev.options.filter((o) => o.id !== opt.id),
                    }))
                  }
                  className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600"
                  aria-label="刪除方案"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
        <form onSubmit={handleAddOption} className="mt-2.5 flex gap-1.5">
          <input
            type="text"
            value={newOptionText}
            onChange={(e) => setNewOptionText(e.target.value)}
            placeholder="新增替代方案..."
            className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>
      </section>

      {/* Epistemic Tagging */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold text-slate-900">事實、假設與未知</h3>
          <div className="flex flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setEpiFilter('all')}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${
                epiFilter === 'all'
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              全部
            </button>
            {(Object.keys(EPISTEMIC_META) as EpistemicKind[]).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setEpiFilter(kind)}
                className={`rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                  epiFilter === kind
                    ? EPISTEMIC_META[kind].badgeClass
                    : 'border-transparent bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {EPISTEMIC_META[kind].label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          {filteredEpistemic.map((item) => {
            const meta = EPISTEMIC_META[item.kind];
            return (
              <div
                key={item.id}
                className={`flex items-start justify-between gap-2 rounded-lg border border-slate-100 border-l-2 bg-slate-50/50 px-3 py-2 ${meta.borderClass}`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <select
                      value={item.kind}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          epistemicItems: prev.epistemicItems.map((x) =>
                            x.id === item.id
                              ? { ...x, kind: e.target.value as EpistemicKind }
                              : x
                          ),
                        }))
                      }
                      className={`rounded border px-1.5 py-0.5 text-[11px] font-medium outline-none ${meta.badgeClass}`}
                    >
                      {(Object.keys(EPISTEMIC_META) as EpistemicKind[]).map((k) => (
                        <option key={k} value={k}>
                          {EPISTEMIC_META[k].label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={item.text}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        epistemicItems: prev.epistemicItems.map((x) =>
                          x.id === item.id ? { ...x, text: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full bg-transparent text-xs text-slate-800 outline-none"
                  />
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        epistemicItems: prev.epistemicItems.map((x) =>
                          x.id === item.id ? { ...x, confirmed: !x.confirmed } : x
                        ),
                      }))
                    }
                    className={`rounded p-1 ${
                      item.confirmed
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'text-slate-400 hover:bg-slate-200'
                    }`}
                    aria-label="確認"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChange((prev) => ({
                        ...prev,
                        epistemicItems: prev.epistemicItems.filter((x) => x.id !== item.id),
                      }))
                    }
                    className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-rose-600"
                    aria-label="刪除"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        <form onSubmit={handleAddEpistemic} className="mt-2.5 flex gap-1.5">
          <select
            value={newEpiKind}
            onChange={(e) => setNewEpiKind(e.target.value as EpistemicKind)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-700 outline-none"
          >
            {(Object.keys(EPISTEMIC_META) as EpistemicKind[]).map((k) => (
              <option key={k} value={k}>
                {EPISTEMIC_META[k].label}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newEpiText}
            onChange={(e) => setNewEpiText(e.target.value)}
            placeholder="補充事實、假設或待查資訊..."
            className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>
      </section>
    </div>
  );
}
