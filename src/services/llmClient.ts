import type {
  ApiSettings,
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

async function callGemini(
  settings: ApiSettings,
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
  expectJson: boolean
): Promise<string> {
  const model = settings.model.trim() || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(settings.apiKey.trim())}`;

  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));

  const body: Record<string, unknown> = {
    systemInstruction: {
      parts: [{ text: systemPrompt }],
    },
    contents,
    generationConfig: {
      temperature: 0.4,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API 錯誤 (${res.status})：${errText.slice(0, 180) || res.statusText}`);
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
  expectJson: boolean
): Promise<string> {
  const base = (settings.baseUrl.trim() || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const model = settings.model.trim() || 'gpt-4o-mini';
  const url = `${base}/chat/completions`;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (settings.apiKey.trim()) {
    headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  }

  const body: Record<string, unknown> = {
    model,
    temperature: 0.4,
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({ role: m.role, content: m.content })),
    ],
    ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
  };

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`LLM API 錯誤 (${res.status})：${errText.slice(0, 180) || res.statusText}`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const text = data.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('LLM API 未回傳有效文字內容。');
  }
  return text;
}

async function dispatchTextCall(
  settings: ApiSettings,
  systemPrompt: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
  expectJson: boolean
): Promise<string> {
  if (settings.provider === 'gemini') {
    if (!settings.apiKey.trim()) {
      throw new Error('尚未設定 Gemini API Key，請先至右上角「API 設定」填寫，或切換至 Demo 預覽模式。');
    }
    return callGemini(settings, systemPrompt, messages, expectJson);
  }
  if (settings.provider === 'openai') {
    const isLocal =
      settings.baseUrl.includes('localhost') || settings.baseUrl.includes('127.0.0.1');
    if (!settings.apiKey.trim() && !isLocal) {
      throw new Error('尚未設定 API Key，請先至右上角「API 設定」填寫，或切換至 Demo 預覽模式。');
    }
    return callOpenAiCompatible(settings, systemPrompt, messages, expectJson);
  }
  throw new Error('未支援的 API 供應商。');
}

export async function runGuidedTurn(
  session: DecisionSession,
  settings: ApiSettings,
  latestUserText: string,
  action: UserControlAction = 'normal'
): Promise<GuidedAiResponse> {
  if (settings.provider === 'demo') {
    await sleep(450);
    return generateDemoGuidedResponse(session, latestUserText, action);
  }

  const systemPrompt = buildGuidedSystemPrompt(session, action);
  const chatHistory = session.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));

  if (chatHistory.length === 0 && latestUserText) {
    chatHistory.push({ role: 'user', content: latestUserText });
  }

  const raw = await dispatchTextCall(settings, systemPrompt, chatHistory, true);
  try {
    const parsed = extractJsonObject<GuidedAiResponse>(raw);
    return {
      phase: parsed.phase || session.currentPhase,
      role: parsed.role || 'Explorer',
      framework: parsed.framework || '決策思考框架',
      question: parsed.question || raw,
      questionPurpose: parsed.questionPurpose || '釐清影響決策的關鍵資訊。',
      phaseReadyToAdvance: Boolean(parsed.phaseReadyToAdvance),
      phaseSummary: parsed.phaseSummary,
      suggestedNextPhase: parsed.suggestedNextPhase,
      problemStatement: parsed.problemStatement,
      minerva: parsed.minerva,
      newValues: parsed.newValues,
      newOptions: parsed.newOptions,
      epistemicUpdates: parsed.epistemicUpdates,
      mcdaSuggestion: parsed.mcdaSuggestion,
    };
  } catch {
    // Safe fallback if model returned plain text instead of strict JSON
    return {
      phase: session.currentPhase,
      role: 'Explorer',
      framework: '自由對話分析',
      question: raw,
      questionPurpose: '延續思考脈絡（模型回傳純文字格式，已自動容錯顯示）。',
    };
  }
}

export async function runBaselineTurn(
  session: DecisionSession,
  settings: ApiSettings,
  latestUserText: string
): Promise<string> {
  if (settings.provider === 'demo') {
    await sleep(400);
    return generateDemoBaselineResponse(session, latestUserText);
  }

  const chatHistory = session.messages.map((m) => ({
    role: m.role,
    content: m.content,
  }));
  return dispatchTextCall(settings, BASELINE_SYSTEM_PROMPT, chatHistory, false);
}

export async function generateDecisionReport(
  session: DecisionSession,
  settings: ApiSettings
): Promise<DecisionReport> {
  if (settings.provider === 'demo') {
    await sleep(500);
    return generateDemoReport(session);
  }

  const prompt = buildReportPrompt(session);
  const raw = await dispatchTextCall(
    settings,
    prompt,
    [{ role: 'user', content: '請依據以上脈絡產生完整決策報告 JSON。' }],
    true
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
