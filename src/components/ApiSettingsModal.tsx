import { useState } from 'react';
import { CheckCircle2, Loader2, X } from 'lucide-react';
import { testApiConnection } from '../services/llmClient';
import type { ApiProvider, ApiSettings } from '../types/decision';

interface ApiSettingsModalProps {
  settings: ApiSettings;
  onSave: (next: ApiSettings) => void;
  onClose: () => void;
}

const PROVIDERS: { id: ApiProvider; label: string }[] = [
  { id: 'demo', label: 'Demo 預覽' },
  { id: 'gemini', label: 'Google Gemini' },
  { id: 'openai', label: 'OpenAI 相容' },
];

const GEMINI_MODELS = [
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash' },
  { id: 'gemini-2.5-flash-lite', label: 'gemini-2.5-flash-lite' },
  { id: 'gemini-2.5-pro', label: 'gemini-2.5-pro' },
  { id: 'gemini-3.5-flash-lite', label: 'gemini-3.5-flash-lite' },
  { id: 'gemini-3.8-flash', label: 'gemini-3.8-flash' },
  { id: 'gemini-3.1-pro-preview', label: 'gemini-3.1-pro-preview' },
];

const OPENAI_PRESETS = [
  {
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    models: [
      'openai/gpt-4o-mini',
      'openai/gpt-4o',
      'openai/o3-mini',
      'anthropic/claude-3.5-sonnet',
      'anthropic/claude-3.7-sonnet',
      'google/gemini-2.5-flash',
      'deepseek/deepseek-chat',
      'meta-llama/llama-3.3-70b-instruct',
    ],
  },
  {
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    models: [
      'llama-3.3-70b-versatile',
      'llama-3.1-8b-instant',
      'deepseek-r1-distill-llama-70b',
      'qwen-qwq-32b',
    ],
  },
  {
    label: 'Ollama',
    baseUrl: 'http://localhost:11434/v1',
    models: ['llama3.1', 'qwen2.5', 'gemma3', 'deepseek-r1'],
  },
  {
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    models: ['gpt-4o-mini', 'gpt-4o', 'gpt-4.1-mini', 'gpt-4.1', 'o3-mini'],
  },
];

const CUSTOM_MODEL_VALUE = '__custom__';

function getModelOptions(provider: ApiProvider, baseUrl: string): { id: string; label: string }[] {
  if (provider === 'gemini') {
    return GEMINI_MODELS;
  }
  const matchedPreset = OPENAI_PRESETS.find((p) => baseUrl.includes(p.baseUrl));
  const list = matchedPreset ? matchedPreset.models : OPENAI_PRESETS[0].models;
  return list.map((id) => ({ id, label: id }));
}

export function ApiSettingsModal({ settings, onSave, onClose }: ApiSettingsModalProps) {
  const [draft, setDraft] = useState<ApiSettings>(settings);
  const [customMode, setCustomMode] = useState<boolean>(() => {
    if (settings.provider === 'demo') return false;
    const opts = getModelOptions(settings.provider, settings.baseUrl);
    return Boolean(settings.model && !opts.some((o) => o.id === settings.model));
  });
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string } | null>(null);

  const modelOptions = getModelOptions(draft.provider, draft.baseUrl);
  const effectiveModel = draft.model || modelOptions[0]?.id || '';
  const selectValue = customMode ? CUSTOM_MODEL_VALUE : effectiveModel;

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const payload =
        draft.provider === 'demo' ? draft : { ...draft, model: effectiveModel };
      const msg = await testApiConnection(payload);
      setTestResult({ ok: true, message: msg });
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : '連線測試失敗',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft.provider === 'demo' ? draft : { ...draft, model: effectiveModel });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 px-4 backdrop-blur-[1px]">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">API 連線設定</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="關閉"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-100 p-1">
            {PROVIDERS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setTestResult(null);
                  setCustomMode(false);
                  setDraft((prev) => ({
                    ...prev,
                    provider: p.id,
                    model:
                      p.id === 'gemini'
                        ? prev.provider === 'gemini'
                          ? prev.model || 'gemini-2.5-flash'
                          : 'gemini-2.5-flash'
                        : p.id === 'openai'
                          ? prev.provider === 'openai'
                            ? prev.model || 'openai/gpt-4o-mini'
                            : 'openai/gpt-4o-mini'
                          : '',
                    baseUrl:
                      p.id === 'openai' && prev.provider !== 'openai'
                        ? 'https://openrouter.ai/api/v1'
                        : prev.baseUrl,
                  }));
                }}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                  draft.provider === p.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {draft.provider !== 'demo' && (
            <>
              {draft.provider === 'openai' && (
                <div className="flex flex-wrap gap-1.5">
                  {OPENAI_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        setTestResult(null);
                        setCustomMode(false);
                        setDraft((prev) => ({
                          ...prev,
                          baseUrl: preset.baseUrl,
                          model: preset.models[0],
                        }));
                      }}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                        draft.baseUrl.includes(preset.baseUrl)
                          ? 'border-blue-200 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  API Key
                </label>
                <input
                  type="password"
                  value={draft.apiKey}
                  onChange={(e) => {
                    setTestResult(null);
                    setDraft({ ...draft, apiKey: e.target.value });
                  }}
                  placeholder={
                    draft.provider === 'gemini' ? 'AIza...' : 'sk-... (本機 Ollama 可留空)'
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                />
              </div>

              {draft.provider === 'openai' && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700">
                    Base URL
                  </label>
                  <input
                    type="url"
                    value={draft.baseUrl}
                    onChange={(e) => {
                      setTestResult(null);
                      setDraft({ ...draft, baseUrl: e.target.value });
                    }}
                    placeholder="https://openrouter.ai/api/v1"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                  />
                  {draft.baseUrl.includes('api.openai.com') && (
                    <p className="mt-1 text-[11px] text-amber-700">
                      官方 api.openai.com 不支援瀏覽器直接 CORS 請求，純前端建議改用 Google Gemini 或 OpenRouter。
                    </p>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Model
                </label>
                <select
                  value={selectValue}
                  onChange={(e) => {
                    setTestResult(null);
                    const val = e.target.value;
                    if (val === CUSTOM_MODEL_VALUE) {
                      setCustomMode(true);
                    } else {
                      setCustomMode(false);
                      setDraft({ ...draft, model: val });
                    }
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                >
                  {modelOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                  <option value={CUSTOM_MODEL_VALUE}>自訂模型...</option>
                </select>

                {customMode && (
                  <input
                    type="text"
                    value={draft.model}
                    onChange={(e) => {
                      setTestResult(null);
                      setDraft({ ...draft, model: e.target.value });
                    }}
                    placeholder={
                      draft.provider === 'gemini' ? 'gemini-2.5-flash' : 'openai/gpt-4o-mini'
                    }
                    className="mt-2 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                  />
                )}
              </div>
            </>
          )}

          {draft.provider === 'demo' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              目前使用內建 Demo 引擎，無須 API Key 即可完整體驗六階段對話、共構面板與 MCDA 分析。
            </div>
          )}

          {testResult && (
            <div
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs ${
                testResult.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              {testResult.ok && <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
              <span>{testResult.message}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            {draft.provider !== 'demo' ? (
              <button
                type="button"
                onClick={handleTest}
                disabled={testing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                {testing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>測試連線</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3.5 py-2 text-sm text-slate-600 hover:bg-slate-100"
              >
                取消
              </button>
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                儲存
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
