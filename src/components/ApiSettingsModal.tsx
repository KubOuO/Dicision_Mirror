import { useState } from 'react';
import { X } from 'lucide-react';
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

export function ApiSettingsModal({ settings, onSave, onClose }: ApiSettingsModalProps) {
  const [draft, setDraft] = useState<ApiSettings>(settings);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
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
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    provider: p.id,
                    model:
                      p.id === 'gemini'
                        ? prev.provider === 'gemini'
                          ? prev.model
                          : 'gemini-2.5-flash'
                        : p.id === 'openai'
                          ? prev.provider === 'openai'
                            ? prev.model
                            : 'gpt-4o-mini'
                          : '',
                  }))
                }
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
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  API Key
                </label>
                <input
                  type="password"
                  value={draft.apiKey}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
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
                    onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
                    placeholder="https://api.openai.com/v1"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                  />
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Model
                </label>
                <input
                  type="text"
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value })}
                  placeholder={
                    draft.provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'
                  }
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500"
                />
              </div>
            </>
          )}

          {draft.provider === 'demo' && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-600">
              目前使用內建 Demo 引擎，無須 API Key 即可完整體驗六階段對話、共構面板與 MCDA 分析。
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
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
        </form>
      </div>
    </div>
  );
}
