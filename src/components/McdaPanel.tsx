import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Plus, Scale, Trash2 } from 'lucide-react';
import type { DecisionSession } from '../types/decision';
import { uid } from '../utils/storage';

interface McdaPanelProps {
  session: DecisionSession;
  onChange: (updater: (prev: DecisionSession) => DecisionSession) => void;
}

const CHART_COLORS = ['#2563eb', '#0d9488', '#7c3aed', '#d97706', '#e11d48'];

export function McdaPanel({ session, onChange }: McdaPanelProps) {
  const [newCritName, setNewCritName] = useState('');
  const [chartType, setChartType] = useState<'bar' | 'radar'>('bar');

  const criteria = session.mcda.criteria;
  const options = session.options;

  const totalWeight = useMemo(
    () => criteria.reduce((sum, c) => sum + Math.max(0, c.weight), 0),
    [criteria]
  );

  const rankedOptions = useMemo(() => {
    return options
      .map((opt, idx) => {
        let weightedSum = 0;
        for (const c of criteria) {
          const score = session.mcda.scores[opt.id]?.[c.id]?.score ?? 3;
          const normWeight = totalWeight > 0 ? Math.max(0, c.weight) / totalWeight : 0;
          weightedSum += score * normWeight;
        }
        return {
          option: opt,
          score: Number(weightedSum.toFixed(2)),
          color: CHART_COLORS[idx % CHART_COLORS.length],
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [options, criteria, session.mcda.scores, totalWeight]);

  const radarData = useMemo(() => {
    return criteria.map((c) => {
      const row: Record<string, string | number> = { criterion: c.name };
      options.forEach((opt) => {
        row[opt.id] = session.mcda.scores[opt.id]?.[c.id]?.score ?? 3;
      });
      return row;
    });
  }, [criteria, options, session.mcda.scores]);

  const handleInitDefaultMatrix = () => {
    const defaults = [
      { id: uid('crit'), name: '長期發展', weight: 35 },
      { id: uid('crit'), name: '個人價值契合', weight: 25 },
      { id: uid('crit'), name: '經濟與安全感', weight: 20 },
      { id: uid('crit'), name: '風險與可逆性', weight: 20 },
    ];
    onChange((prev) => ({
      ...prev,
      mcda: { ...prev.mcda, criteria: defaults },
    }));
  };

  const handleNormalizeWeights = () => {
    if (criteria.length === 0 || totalWeight === 0) return;
    const rawScaled = criteria.map((c) => Math.round((Math.max(0, c.weight) / totalWeight) * 100));
    const diff = 100 - rawScaled.reduce((a, b) => a + b, 0);
    if (rawScaled.length > 0) {
      rawScaled[0] = Math.max(0, rawScaled[0] + diff);
    }
    onChange((prev) => ({
      ...prev,
      mcda: {
        ...prev.mcda,
        criteria: prev.mcda.criteria.map((c, i) => ({ ...c, weight: rawScaled[i] })),
      },
    }));
  };

  const handleAddCriterion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCritName.trim()) return;
    onChange((prev) => ({
      ...prev,
      mcda: {
        ...prev.mcda,
        criteria: [...prev.mcda.criteria, { id: uid('crit'), name: newCritName.trim(), weight: 20 }],
      },
    }));
    setNewCritName('');
  };

  const handleScoreChange = (optionId: string, criterionId: string, score: number) => {
    onChange((prev) => {
      const existing = prev.mcda.scores[optionId]?.[criterionId];
      return {
        ...prev,
        mcda: {
          ...prev.mcda,
          scores: {
            ...prev.mcda.scores,
            [optionId]: {
              ...(prev.mcda.scores[optionId] || {}),
              [criterionId]: {
                score,
                rationale: existing?.rationale || '',
                source: 'user_confirmed',
              },
            },
          },
        },
      };
    });
  };

  const reversibilityLabel = (r: string) =>
    r === 'high' ? '高可逆' : r === 'medium' ? '中可逆' : r === 'low' ? '低可逆' : '未知';

  return (
    <div className="space-y-6 p-5">
      {/* Qualitative Option Cards */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <h3 className="mb-3 text-xs font-semibold text-slate-900">方案影響與風險比較</h3>
        {options.length === 0 ? (
          <div className="rounded-lg bg-slate-50 px-3 py-4 text-center text-xs text-slate-400">
            尚未建立比較方案
          </div>
        ) : (
          <div className="space-y-3">
            {options.map((opt) => (
              <div
                key={opt.id}
                className="rounded-lg border border-slate-100 bg-slate-50/60 p-3"
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900">{opt.title}</span>
                  <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                    {reversibilityLabel(opt.reversibility)}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-[11px] font-medium text-emerald-700">優勢</span>
                    <ul className="mt-0.5 list-disc pl-4 text-slate-700">
                      {opt.pros.length > 0 ? (
                        opt.pros.map((p, i) => <li key={i}>{p}</li>)
                      ) : (
                        <li className="text-slate-400">—</li>
                      )}
                    </ul>
                  </div>
                  <div>
                    <span className="text-[11px] font-medium text-rose-700">代價／風險</span>
                    <ul className="mt-0.5 list-disc pl-4 text-slate-700">
                      {opt.cons.length > 0 ? (
                        opt.cons.map((c, i) => <li key={i}>{c}</li>)
                      ) : (
                        <li className="text-slate-400">—</li>
                      )}
                    </ul>
                  </div>
                </div>
                {(opt.shortTermImpact || opt.longTermImpact || opt.worstCase) && (
                  <div className="mt-2 space-y-1 border-t border-slate-200/70 pt-2 text-[11px] text-slate-600">
                    {opt.shortTermImpact && <div>短期：{opt.shortTermImpact}</div>}
                    {opt.longTermImpact && <div>長期：{opt.longTermImpact}</div>}
                    {opt.worstCase && <div className="text-rose-700">最壞情境：{opt.worstCase}</div>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* MCDA Matrix & Sensitivity */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold text-slate-900">MCDA 多準則比較</h3>
            {criteria.length > 0 && (
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                  totalWeight === 100
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-amber-50 text-amber-700'
                }`}
              >
                總權重 {totalWeight}%
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {criteria.length > 0 && totalWeight !== 100 && (
              <button
                type="button"
                onClick={handleNormalizeWeights}
                className="rounded-md bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700 hover:bg-amber-100"
              >
                校正為 100%
              </button>
            )}
            {criteria.length === 0 && (
              <button
                type="button"
                onClick={handleInitDefaultMatrix}
                className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
              >
                <Scale className="h-3 w-3" />
                <span>建立預設準則</span>
              </button>
            )}
          </div>
        </div>

        {/* Criteria Sliders */}
        {criteria.length > 0 && (
          <div className="mb-4 space-y-2.5">
            {criteria.map((c) => (
              <div key={c.id} className="flex items-center gap-2.5">
                <input
                  type="text"
                  value={c.name}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      mcda: {
                        ...prev.mcda,
                        criteria: prev.mcda.criteria.map((x) =>
                          x.id === c.id ? { ...x, name: e.target.value } : x
                        ),
                      },
                    }))
                  }
                  className="w-28 shrink-0 rounded border border-transparent bg-transparent px-1 py-0.5 text-xs font-medium text-slate-700 outline-none focus:border-slate-200 focus:bg-slate-50"
                />
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={c.weight}
                  onChange={(e) => {
                    const nextW = Number(e.target.value);
                    onChange((prev) => ({
                      ...prev,
                      mcda: {
                        ...prev.mcda,
                        criteria: prev.mcda.criteria.map((x) =>
                          x.id === c.id ? { ...x, weight: nextW } : x
                        ),
                      },
                    }));
                  }}
                  className="h-1.5 flex-1 cursor-pointer accent-blue-600"
                />
                <span className="w-10 text-right text-xs font-medium tabular-nums text-slate-700">
                  {c.weight}%
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChange((prev) => ({
                      ...prev,
                      mcda: {
                        ...prev.mcda,
                        criteria: prev.mcda.criteria.filter((x) => x.id !== c.id),
                      },
                    }))
                  }
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                  aria-label="刪除準則"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleAddCriterion} className="mb-4 flex gap-1.5">
          <input
            type="text"
            value={newCritName}
            onChange={(e) => setNewCritName(e.target.value)}
            placeholder="新增評估準則..."
            className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs outline-none focus:border-blue-500"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </form>

        {/* Scoring Grid */}
        {criteria.length > 0 && options.length > 0 && (
          <div className="mb-5 overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2 font-medium">方案</th>
                  {criteria.map((c) => (
                    <th key={c.id} className="px-2 py-2 text-center font-medium">
                      {c.name}
                    </th>
                  ))}
                  <th className="py-2 pl-2 text-right font-semibold text-slate-900">加權</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {options.map((opt) => {
                  const ranked = rankedOptions.find((r) => r.option.id === opt.id);
                  return (
                    <tr key={opt.id}>
                      <td className="py-2 pr-2 font-medium text-slate-800">{opt.title}</td>
                      {criteria.map((c) => {
                        const cell = session.mcda.scores[opt.id]?.[c.id];
                        const val = cell?.score ?? 3;
                        const isConfirmed = cell?.source === 'user_confirmed';
                        return (
                          <td key={c.id} className="px-1.5 py-2 text-center">
                            <select
                              value={val}
                              onChange={(e) =>
                                handleScoreChange(opt.id, c.id, Number(e.target.value))
                              }
                              title={cell?.rationale || (isConfirmed ? '已確認' : 'AI 暫定')}
                              className={`rounded border px-1.5 py-1 text-xs font-medium outline-none ${
                                isConfirmed
                                  ? 'border-blue-200 bg-blue-50 text-blue-800'
                                  : 'border-slate-200 bg-slate-50 text-slate-700'
                              }`}
                            >
                              {[1, 2, 3, 4, 5].map((n) => (
                                <option key={n} value={n}>
                                  {n}
                                </option>
                              ))}
                            </select>
                          </td>
                        );
                      })}
                      <td className="py-2 pl-2 text-right font-semibold tabular-nums text-slate-900">
                        {ranked?.score ?? '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Recharts Visualization */}
        {criteria.length > 0 && options.length > 0 && (
          <div className="border-t border-slate-100 pt-4">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex flex-wrap items-center gap-1.5">
                {rankedOptions.map((item, idx) => (
                  <span
                    key={item.option.id}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium ${
                      idx === 0
                        ? 'bg-blue-50 text-blue-700 ring-1 ring-blue-200'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <span>#{idx + 1}</span>
                    <span className="max-w-[120px] truncate">{item.option.title}</span>
                    <span className="tabular-nums">{item.score}</span>
                  </span>
                ))}
              </div>

              <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setChartType('bar')}
                  className={`rounded-md px-2 py-1 font-medium ${
                    chartType === 'bar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  總分圖
                </button>
                <button
                  type="button"
                  onClick={() => setChartType('radar')}
                  className={`rounded-md px-2 py-1 font-medium ${
                    chartType === 'radar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  雷達圖
                </button>
              </div>
            </div>

            <div className="h-52 w-full">
              {chartType === 'bar' ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={rankedOptions.map((r) => ({
                      name: r.option.title,
                      score: r.score,
                      color: r.color,
                    }))}
                    layout="vertical"
                    margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                    <XAxis type="number" domain={[0, 5]} tick={{ fontSize: 11, fill: '#64748b' }} />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={110}
                      tick={{ fontSize: 11, fill: '#334155' }}
                    />
                    <Tooltip />
                    <Bar dataKey="score" name="加權總分" radius={[0, 6, 6, 0]} barSize={22}>
                      {rankedOptions.map((entry) => (
                        <Cell key={entry.option.id} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#e2e8f0" />
                    <PolarAngleAxis dataKey="criterion" tick={{ fontSize: 11, fill: '#475569' }} />
                    <PolarRadiusAxis domain={[0, 5]} tick={{ fontSize: 10, fill: '#94a3b8' }} />
                    {options.map((opt, idx) => (
                      <Radar
                        key={opt.id}
                        name={opt.title}
                        dataKey={opt.id}
                        stroke={CHART_COLORS[idx % CHART_COLORS.length]}
                        fill={CHART_COLORS[idx % CHART_COLORS.length]}
                        fillOpacity={0.15}
                      />
                    ))}
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
