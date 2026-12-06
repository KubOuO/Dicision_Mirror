import { MAX_QUESTIONS_PER_PHASE, NEXT_PHASE_MAP } from '../constants/decisionConfig';
import type { DecisionSession, PhaseId } from '../types/decision';

export type UserControlAction =
  | 'normal'
  | 'skip'
  | 'why'
  | 'devils_advocate'
  | 'summarize';

const PHASE_GUIDANCE: Record<PhaseId, string> = {
  problem_discovery:
    'Minerva（現況/目標/障礙/限制）釐清核心問題，角色通常為 Explorer。',
  self_discovery:
    '蘇格拉底式提問區分內在動機與外在期待，探索價值觀與底線，角色通常為 Explorer。',
  blind_spot_discovery:
    'WRAP（擴大選項 Widen、驗證假設 Reality-test、拉開距離 Distance、預先準備 Prepare），角色為 Challenger 或 Devil\'s Advocate。',
  holistic_analysis:
    '檢視短期/長期影響、機會成本、最壞情境、利害關係人與可逆性，角色為 Strategist。',
  rational_evaluation:
    '建立 MCDA 準則（權重總和 100）與各方案 1–5 分暫定估計供使用者調整，角色為 Strategist。',
  decision_reflection:
    '整合所有權衡、提出有條件考量與下一步行動，角色為 Synthesizer。',
};

export function buildGuidedSystemPrompt(
  session: DecisionSession,
  action: UserControlAction = 'normal'
): string {
  const askedInPhase = session.messages.filter(
    (m) => m.role === 'assistant' && m.phase === session.currentPhase
  ).length;
  const nextPhase = NEXT_PHASE_MAP[session.currentPhase];
  const isFinalQuestionOfPhase = askedInPhase >= MAX_QUESTIONS_PER_PHASE - 1;

  const compactMinerva = Object.fromEntries(
    Object.entries(session.minerva).filter(([, v]) => Boolean(v && v.trim()))
  );

  const stateSnapshot: Record<string, unknown> = {
    phase: session.currentPhase,
    asked: `${askedInPhase}/${MAX_QUESTIONS_PER_PHASE}`,
    ...(session.problemStatement ? { problem: session.problemStatement, confirmed: session.problemConfirmed } : {}),
    ...(Object.keys(compactMinerva).length > 0 ? { minerva: compactMinerva } : {}),
    ...(session.values.length > 0
      ? {
          values: session.values.map((v) => ({
            label: v.label,
            nonNegotiable: v.nonNegotiable || undefined,
            confirmed: v.confirmed || undefined,
          })),
        }
      : {}),
    ...(session.options.length > 0
      ? {
          options: session.options.map((o) => ({
            title: o.title,
            pros: o.pros.length ? o.pros : undefined,
            cons: o.cons.length ? o.cons : undefined,
            reversibility: o.reversibility !== 'unknown' ? o.reversibility : undefined,
          })),
        }
      : {}),
    ...(session.epistemicItems.length > 0
      ? {
          epistemic: session.epistemicItems.map((e) => ({ kind: e.kind, text: e.text })),
        }
      : {}),
    ...(session.mcda.criteria.length > 0
      ? { mcda: session.mcda.criteria.map((c) => `${c.name}(${c.weight}%)`) }
      : {}),
  };

  const baseActionInstruction =
    action === 'why'
      ? '解釋提出上個問題的動機與對決策的影響，再補一個後續引導問題。'
      : action === 'devils_advocate'
        ? '切換為 Devil\'s Advocate，提出合理具體的反方論點或盲點，並提出一個反思問題。'
        : action === 'skip'
          ? '使用者跳過上題，不重複追問，改從另一高資訊價值角度切入或建議進入下一階段。'
          : action === 'summarize'
            ? '在 phaseSummary 整理本階段重點與未明朗處，於 question 詢問是否修正或推進。'
            : '依據缺口提出對最終決斷影響最大的單一核心問題，或建議推進階段。';

  const actionInstruction = isFinalQuestionOfPhase
    ? `${baseActionInstruction} 警告：本階段最後 1 題（第 ${MAX_QUESTIONS_PER_PHASE}/${MAX_QUESTIONS_PER_PHASE} 題）。只問最具決定性的問題並設 phaseReadyToAdvance=true${
        nextPhase ? `、suggestedNextPhase="${nextPhase}"` : ''
      }。`
    : baseActionInstruction;

  return `你是 Decision Mirror（HAII 決策思考夥伴），只用繁體中文回覆（可保留 Minerva/WRAP/MCDA）。
規則：
1. 不替使用者決定、不迎合、不編造事實；資料不足標示 unknown。
2. 每階段最多 ${MAX_QUESTIONS_PER_PHASE} 題（通常 2–3 題即可），只問會大幅影響最終決斷的問題，嚴禁瑣碎重複；資訊足夠即設 phaseReadyToAdvance=true。
3. 本階段任務：${PHASE_GUIDANCE[session.currentPhase]}
4. 每次附上 2–4 個精簡互斥的 questionOptions（約 6–20 字，不含「其他」），適合多選時設 allowMultiple=true。
5. 精簡有力，把 "question" 放在 JSON 前面欄位。

狀態：${JSON.stringify(stateSnapshot)}
指令：${actionInstruction}

只回傳合法 JSON（勿加多餘文字）：
{
  "question": "主要回覆與單一核心問題",
  "questionPurpose": "一句話說明提問目的（15-30字）",
  "questionOptions": ["選項1", "選項2", "選項3"],
  "allowMultiple": false,
  "phase": "${session.currentPhase}",
  "role": "Explorer | Challenger | Devil's Advocate | Strategist | Synthesizer",
  "framework": "思考框架名稱",
  "phaseReadyToAdvance": false,
  "phaseSummary": "階段重點摘要（選填）",
  "suggestedNextPhase": "下一階段ID（選填）",
  "problemStatement": "問題定義（選填）",
  "minerva": { "currentState": "", "goal": "", "obstacles": "", "constraints": "" },
  "newValues": [{ "label": "價值觀", "priority": "core | important | nice_to_have", "nonNegotiable": false }],
  "newOptions": [{ "title": "方案", "pros": [], "cons": [], "shortTermImpact": "", "longTermImpact": "", "reversibility": "high | medium | low | unknown", "worstCase": "" }],
  "epistemicUpdates": [{ "text": "陳述", "kind": "fact | assumption | inference | unknown" }],
  "mcdaSuggestion": { "criteria": [{ "name": "準則", "weight": 30 }], "scores": [{ "optionTitle": "方案", "criterionName": "準則", "score": 4, "rationale": "依據" }] }
}`;
}

export const BASELINE_SYSTEM_PROMPT = `你是理性高效的 AI 決策顧問。針對使用者的抉擇問題，直接給予條列利弊分析與具體建議方向。請使用繁體中文，語氣自然精簡。`;

export function buildReportPrompt(session: DecisionSession): string {
  const context = {
    title: session.title,
    problemStatement: session.problemStatement || session.initialPrompt,
    minerva: session.minerva,
    values: session.values,
    options: session.options,
    epistemicItems: session.epistemicItems,
    mcda: session.mcda,
    recentMessages: session.messages.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    })),
    finalDecision: session.finalDecision,
  };

  return `你是 Decision Mirror 的 Synthesizer。請依以下對話與確認資料產出個人化決策報告 JSON（繁體中文）。
規範：不可將 AI 建議寫成使用者已做的決定；資料不足列於 uncertainties 或 infoToVerify，不可編造。

輸入：${JSON.stringify(context)}

只回傳合法 JSON：
{
  "problemDefinition": "核心問題定義",
  "personalValues": ["價值觀與底線"],
  "keyAssumptions": [{ "text": "關鍵假設或未知", "kind": "fact | assumption | inference | unknown" }],
  "alternativeOptions": [{ "title": "方案名稱", "origin": "原始選項 或 AI 協助發掘" }],
  "riskOpportunityAnalysis": [{ "optionTitle": "方案名稱", "opportunities": [], "risks": [], "shortTerm": "", "longTerm": "", "reversibility": "高 / 中 / 低 / 未知" }],
  "decisionMatrixSummary": "MCDA 摘要或定性權衡結果",
  "aiRecommendation": { "conditionalAdvice": "有條件建議", "reasonsFor": [], "reasonsAgainst": [], "uncertainties": [] },
  "actionPlan": { "nextSteps": [], "infoToVerify": [], "revisitCondition": "" }
}`;
}
