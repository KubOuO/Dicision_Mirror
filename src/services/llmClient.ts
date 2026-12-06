import { MAX_QUESTIONS_PER_PHASE, NEXT_PHASE_MAP } from '../constants/decisionConfig';
import type {
  ApiSettings,
  ChatMessage,
  DecisionReport,
  DecisionSession,
  GuidedAiResponse,
} from '../types/decision';
import {
  generateDemoBaselineResponse,
  generateDemoGuidedResponse,
  generateDemoReport,
} from './demoEngine';
import {
  BASELINE_SYSTEM_PROMPT,
  buildGuidedSystemPrompt,
  buildReportPrompt,
  type UserControlAction,
} from './prompts';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractJsonObject<T>(raw: string): T {
  const trimmed = raw.trim();
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fencedMatch ? fencedMatch[1].trim() : trimmed;
  const firstBrace = candidate.indexOf('{');
  const lastBrace = candidate.lastIndexOf('}');
  const jsonText =
    firstBrace >= 0 && lastBrace > firstBrace
      ? candidate.slice(firstBrace, lastBrace + 1)
      : candidate;
  return JSON.parse(jsonText) as T;
}

/**
 * Extracts a partially streamed JSON string field (e.g. "question") while tokens arrive.
 */
function extractPartialJsonField(raw: string, fieldName: string): string {
  const keyMatch = new RegExp(`"${fieldName}"\\s*:\\s*"`).exec(raw);
  if (!keyMatch) return '';
  let i = keyMatch.index + keyMatch[0].length;
  let out = '';
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '"') break;
    if (ch === '\\') {
      if (i + 1 >= raw.length) break;
      const next = raw[i + 1];
      if (next === 'n') {
        out += '\n';
        i += 2;
      } else if (next === 't') {
        out += '\t';
        i += 2;
      } else if (next === 'r') {
        i += 2;
      } else if (next === '"' || next === '\\' || next === '/') {
        out += next;
        i += 2;
      } else if (next === 'u') {
        if (i + 5 >= raw.length) break;
        const hex = raw.slice(i + 2, i + 6);
        const code = Number.parseInt(hex, 16);
        if (!Number.isNaN(code)) out += String.fromCharCode(code);
        i += 6;
      } else {
        out += next;
        i += 2;
      }
    } else {
      out += ch;
      i += 1;
    }
  }
  return out;
}

function buildHistoryWindow(
  messages: ChatMessage[],
  latestUserText: string
): { role: 'user' | 'assistant'; content: string }[] {
  const mapped = messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));
  if (mapped.length === 0 && latestUserText) {
    return [{ role: 'user', content: latestUserText }];
  }
  if (mapped.length <= 9) return mapped;
  return [mapped[0], ...mapped.slice(-8)];
}

function wrapNetworkError(err: unknown, endpointLabel: string, isOpenAiOfficial: boolean): Error {
  if (err instanceof TypeError || (err instanceof Error && /failed to fetch/i.test(err.message))) {
    if (isOpenAiOfficial) {
      return new Error(
        '瀏覽器無法直接連線至官方 OpenAI（api.openai.com 不開放純前端網頁 CORS 跨域請求）。建議改用 Google Gemini、OpenRouter 或 Groq，或切換回 Demo 預覽。'
      );
    }
    return new Error(
      `無法連線至 ${endpointLabel}（可能是網路異常、Base URL 錯誤，或該伺服器未開放瀏覽器 CORS）。`
    );
  }
  return err instanceof Error ? err : new Error('呼叫 AI 時發生未知錯誤');
}

function buildGeminiThinkingConfig(model: string): Record<string, unknown> | undefined {
  const lower = model.toLowerCase();
  const isFlashOrLite = lower.includes('flash') || lower.includes('lite');
  if (/gemini-3|gemini-4/.test(lower)) {
    return { thinkingLevel: isFlashOrLite ? 'MINIMAL' : 'LOW' };
  }
  if (/gemini-2\.5/.test(lower)) {
    return { thinkingBudget: lower.includes('pro') ? 256 : 0 };
  }
  return undefined;
}

async function readSseStream(
  res: Response,
  extractChunk: (jsonLine: string) => string,
  onFullText?: (accumulated: string) => void
): Promise<string> {
  if (!res.body) {
    throw new Error('串流回應異常：無可用資料流。');
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let fullText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newlineIndex: number;
    while ((newlineIndex = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, newlineIndex).trim();
      buffer = buffer.slice(newlineIndex + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const piece = extractChunk(payload);
        if (piece) {
          fullText += piece;
          onFullText?.(fullText);
        }
      } catch {
        // Ignore partial or non-JSON keepalive lines
      }
    }
  }

  return fullText;
}

async function callGemini(
  settings: ApiSettings,
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
  expectJson: boolean,
  maxOutputTokens: number,
  onStreamFullText?: (accumulated: string) => void
): Promise<string> {
  const apiKey = settings.apiKey.trim();
  if (/^(sk-|gsk_)/i.test(apiKey)) {
    throw new Error(
      '偵測到 sk- / gsk_ 格式金鑰，這不是 Google Gemini API Key（應為 AIza 開頭）。請改用「OpenAI 相容」分頁或填入 Gemini 金鑰。'
    );
  }

  const model = settings.model.trim() || 'gemini-2.5-flash';
  const useStream = Boolean(onStreamFullText);
  const actionPath = useStream ? 'streamGenerateContent?alt=sse&' : 'generateContent?';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:${actionPath}key=${encodeURIComponent(apiKey)}`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const sendRequest = async (includeThinkingConfig: boolean): Promise<Response> => {
    const thinkingConfig = includeThinkingConfig ? buildGeminiThinkingConfig(model) : undefined;
    const body: Record<string, unknown> = {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents,
      generationConfig: {
        temperature: 0.4,
        maxOutputTokens,
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
        ...(thinkingConfig ? { thinkingConfig } : {}),
      },
    };

    try {
      return await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (err) {
      throw wrapNetworkError(err, 'Google Gemini API', false);
    }
  };

  let res = await sendRequest(true);
  if (!res.ok && res.status === 400) {
    const errText = await res.text().catch(() => '');
    if (/thinking/i.test(errText)) {
      res = await sendRequest(false);
    } else {
      throw new Error(`Gemini API 錯誤 (400)：${errText.slice(0, 180) || res.statusText}`);
    }
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API 錯誤 (${res.status})：${errText.slice(0, 180) || res.statusText}`);
  }

  if (useStream) {
    const streamed = await readSseStream(
      res,
      (payload) => {
        const chunk = JSON.parse(payload) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        return chunk.candidates?.[0]?.content?.parts?.[0]?.text || '';
      },
      onStreamFullText
    );
    if (!streamed) {
      throw new Error('Gemini API 未回傳有效文字內容。');
    }
    return streamed;
  }

  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Gemini API 未回傳有效文字內容。');
  }
  return text;
}

async function callOpenAiCompatible(
  settings: ApiSettings,
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
  expectJson: boolean,
  maxTokens: number,
  onStreamFullText?: (accumulated: string) => void
): Promise<string> {
  const apiKey = settings.apiKey.trim();
  const base = (settings.baseUrl.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const isOpenAiOfficial = base.includes('api.openai.com');

  if (/^AIza/i.test(apiKey) && isOpenAiOfficial) {
    throw new Error('偵測到 AIza 開頭的 Google Gemini 金鑰，請切換至「Google Gemini」分頁使用。');
  }

  const model = settings.model.trim() || 'gpt-4o-mini';
  const url = `${base}/chat/completions`;
  const useStream = Boolean(onStreamFullText);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const body: Record<string, unknown> = {
    model,
    temperature: 0.4,
    max_tokens: maxTokens,
    stream: useStream,
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ],
    ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
  };

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
  } catch (err) {
    throw wrapNetworkError(err, base, isOpenAiOfficial);
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`LLM API 錯誤 (${res.status})：${errText.slice(0, 180) || res.statusText}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (useStream && contentType.includes('text/event-stream')) {
    const streamed = await readSseStream(
      res,
      (payload) => {
        const chunk = JSON.parse(payload) as {
          choices?: { delta?: { content?: string } }[];
        };
        return chunk.choices?.[0]?.delta?.content || '';
      },
      onStreamFullText
    );
    if (!streamed) {
      throw new Error('LLM API 未回傳有效文字內容。');
    }
    return streamed;
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('LLM API 未回傳有效文字內容。');
  }
  onStreamFullText?.(text);
  return text;
}

async function dispatchTextCall(
  settings: ApiSettings,
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
  expectJson: boolean,
  maxTokens: number,
  onStreamFullText?: (accumulated: string) => void
): Promise<string> {
  if (settings.provider === 'gemini') {
    if (!settings.apiKey.trim()) {
      throw new Error(
        '尚未設定 Gemini API Key，請先至右上角「API 設定」填寫，或切換至 Demo 預覽模式。'
      );
    }
    return callGemini(settings, systemPrompt, messages, expectJson, maxTokens, onStreamFullText);
  }
  if (settings.provider === 'openai') {
    const isLocal =
      settings.baseUrl.includes('localhost') || settings.baseUrl.includes('127.0.0.1');
    if (!settings.apiKey.trim() && !isLocal) {
      throw new Error('尚未設定 API Key，請先至右上角「API 設定」填寫，或切換至 Demo 預覽模式。');
    }
    return callOpenAiCompatible(
      settings,
      systemPrompt,
      messages,
      expectJson,
      maxTokens,
      onStreamFullText
    );
  }
  throw new Error('未支援的 API 供應商。');
}

export async function testApiConnection(settings: ApiSettings): Promise<string> {
  if (settings.provider === 'demo') {
    return 'Demo 預覽模式可離線使用';
  }
  await dispatchTextCall(
    settings,
    'Reply with OK.',
    [{ role: 'user', content: 'OK' }],
    false,
    32
  );
  return '連線成功';
}

export async function runGuidedTurn(
  session: DecisionSession,
  settings: ApiSettings,
  latestUserText: string,
  action: UserControlAction = 'normal',
  onStreamQuestion?: (partialQuestion: string) => void
): Promise<GuidedAiResponse> {
  const askedInPhase = session.messages.filter(
    (m) => m.role === 'assistant' && m.phase === session.currentPhase
  ).length;
  const nextPhase = NEXT_PHASE_MAP[session.currentPhase];
  const reachedCap = askedInPhase >= MAX_QUESTIONS_PER_PHASE - 1;

  const enforcePhaseCap = (res: GuidedAiResponse): GuidedAiResponse => {
    if (!reachedCap || !nextPhase) {
      return { ...res, phase: session.currentPhase };
    }
    return {
      ...res,
      phase: session.currentPhase,
      phaseReadyToAdvance: true,
      suggestedNextPhase: res.suggestedNextPhase || nextPhase,
      phaseSummary: res.phaseSummary || '已達本階段提問上限，建議進入下一階段。',
    };
  };

  if (settings.provider === 'demo') {
    await sleep(100);
    return enforcePhaseCap(generateDemoGuidedResponse(session, latestUserText, action));
  }

  const systemPrompt = buildGuidedSystemPrompt(session, action);
  const chatHistory = buildHistoryWindow(session.messages, latestUserText);

  const raw = await dispatchTextCall(
    settings,
    systemPrompt,
    chatHistory,
    true,
    900,
    onStreamQuestion
      ? (accumulated) => {
          const partial = extractPartialJsonField(accumulated, 'question');
          if (partial) onStreamQuestion(partial);
        }
      : undefined
  );

  try {
    const parsed = extractJsonObject<GuidedAiResponse>(raw);
    const cleanedOptions = Array.isArray(parsed.questionOptions)
      ? parsed.questionOptions
          .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
          .map((item) => item.trim())
          .slice(0, 5)
      : undefined;
    return enforcePhaseCap({
      phase: session.currentPhase,
      role: parsed.role || 'Explorer',
      framework: parsed.framework || '決策思考框架',
      question: parsed.question || raw,
      questionPurpose: parsed.questionPurpose || '釐清影響決策的關鍵資訊。',
      questionOptions: cleanedOptions?.length ? cleanedOptions : undefined,
      allowMultiple: Boolean(parsed.allowMultiple),
      phaseReadyToAdvance: Boolean(parsed.phaseReadyToAdvance),
      phaseSummary: parsed.phaseSummary,
      suggestedNextPhase: parsed.suggestedNextPhase,
      problemStatement: parsed.problemStatement,
      minerva: parsed.minerva,
      newValues: parsed.newValues,
      newOptions: parsed.newOptions,
      epistemicUpdates: parsed.epistemicUpdates,
      mcdaSuggestion: parsed.mcdaSuggestion,
    });
  } catch {
    return enforcePhaseCap({
      phase: session.currentPhase,
      role: 'Explorer',
      framework: '自由對話分析',
      question: raw,
      questionPurpose: '延續思考脈絡（模型回傳純文字格式，已自動容錯顯示）。',
    });
  }
}

export async function runBaselineTurn(
  session: DecisionSession,
  settings: ApiSettings,
  latestUserText: string,
  onStreamText?: (partialText: string) => void
): Promise<string> {
  if (settings.provider === 'demo') {
    await sleep(100);
    return generateDemoBaselineResponse(session, latestUserText);
  }

  const chatHistory = buildHistoryWindow(session.messages, latestUserText);
  return dispatchTextCall(
    settings,
    BASELINE_SYSTEM_PROMPT,
    chatHistory,
    false,
    1000,
    onStreamText
  );
}

export async function generateDecisionReport(
  session: DecisionSession,
  settings: ApiSettings
): Promise<DecisionReport> {
  if (settings.provider === 'demo') {
    await sleep(120);
    return generateDemoReport(session);
  }

  const prompt = buildReportPrompt(session);
  const raw = await dispatchTextCall(
    settings,
    prompt,
    [{ role: 'user', content: '請依據以上脈絡產生完整決策報告 JSON。' }],
    true,
    2400
  );

  try {
    const parsed = extractJsonObject<Omit<DecisionReport, 'generatedAt'>>(raw);
    return {
      generatedAt: Date.now(),
      problemDefinition: parsed.problemDefinition || session.problemStatement || session.initialPrompt,
      personalValues: Array.isArray(parsed.personalValues) ? parsed.personalValues : [],
      keyAssumptions: Array.isArray(parsed.keyAssumptions) ? parsed.keyAssumptions : [],
      alternativeOptions: Array.isArray(parsed.alternativeOptions) ? parsed.alternativeOptions : [],
      riskOpportunityAnalysis: Array.isArray(parsed.riskOpportunityAnalysis)
        ? parsed.riskOpportunityAnalysis
        : [],
      decisionMatrixSummary: parsed.decisionMatrixSummary || '',
      aiRecommendation: parsed.aiRecommendation || {
        conditionalAdvice: '',
        reasonsFor: [],
        reasonsAgainst: [],
        uncertainties: [],
      },
      actionPlan: parsed.actionPlan || {
        nextSteps: [],
        infoToVerify: [],
        revisitCondition: '',
      },
    };
  } catch {
    return generateDemoReport(session);
  }
}
