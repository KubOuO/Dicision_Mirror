import { EPISTEMIC_META } from '../constants/decisionConfig';
import type { DecisionSession } from '../types/decision';

export function formatReportAsMarkdown(session: DecisionSession): string {
  const report = session.report;
  if (!report) return '';

  const decisionText =
    session.finalDecision.status === 'decided'
      ? session.finalDecision.customDecisionText ||
        session.options.find((o) => o.id === session.finalDecision.chosenOptionId)?.title ||
        '已確認決定'
      : session.finalDecision.status === 'deferred'
        ? '暫不決定（保留進一步驗證）'
        : '尚未決定';

  const lines: string[] = [
    `# Decision Mirror 決策報告：${session.title}`,
    ``,
    `## 1. Problem Definition（問題定義）`,
    report.problemDefinition,
    ``,
    `## 2. Personal Values（個人價值觀）`,
    ...report.personalValues.map((v) => `- ${v}`),
    ``,
    `## 3. Key Assumptions & Unknowns（關鍵假設與未知）`,
    ...report.keyAssumptions.map((k) => `- [${EPISTEMIC_META[k.kind].label}] ${k.text}`),
    ``,
    `## 4. Alternative Options（比較方案與替代方案）`,
    ...report.alternativeOptions.map((o) => `- **${o.title}**（${o.origin}）`),
    ``,
    `## 5. Risk & Opportunity Analysis（風險與機會分析）`,
    ...report.riskOpportunityAnalysis.flatMap((r) => [
      `### ${r.optionTitle}`,
      `- 優勢／機會：${r.opportunities.join('、') || '無'}`,
      `- 風險／代價：${r.risks.join('、') || '無'}`,
      `- 短期影響：${r.shortTerm}`,
      `- 長期影響：${r.longTerm}`,
      `- 可逆性：${r.reversibility}`,
      ``,
    ]),
    `## 6. Decision Matrix（決策比較矩陣摘要）`,
    report.decisionMatrixSummary || '無 MCDA 量化資料',
    ``,
    `## 7. AI Conditional Recommendation（AI 有條件建議）`,
    report.aiRecommendation.conditionalAdvice,
    `- 支持理由：${report.aiRecommendation.reasonsFor.join('；')}`,
    `- 保留／反對理由：${report.aiRecommendation.reasonsAgainst.join('；')}`,
    `- 關鍵不確定性：${report.aiRecommendation.uncertainties.join('；') || '無'}`,
    ``,
    `## 8. Action Plan（下一步行動）`,
    ...report.actionPlan.nextSteps.map((s) => `- [ ] ${s}`),
    `- 待驗證資訊：${report.actionPlan.infoToVerify.join('；') || '無'}`,
    `- 重新評估條件：${report.actionPlan.revisitCondition}`,
    ``,
    `## 9. User's Final Decision（使用者最終決定）`,
    `- 決定狀態：**${decisionText}**`,
    ...(session.finalDecision.rationale ? [`- 決定理由：${session.finalDecision.rationale}`] : []),
  ];

  return lines.join('\n');
}
