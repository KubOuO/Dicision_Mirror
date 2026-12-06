import type {
  DecisionReport,
  DecisionSession,
  GuidedAiResponse,
  PhaseId,
} from '../types/decision';
import type { UserControlAction } from './prompts';

function extractTopicOptions(prompt: string): [string, string] {
  if (prompt.includes('新創') || prompt.includes('轉職')) {
    return ['留在現職穩定累積', '加入早期新創挑戰'];
  }
  if (prompt.includes('研究所') || prompt.includes('出國') || prompt.includes('就業')) {
    return ['畢業直接就業累積資歷', '申請出國攻讀研究所'];
  }
  if (prompt.includes('遠距') || prompt.includes('搬回') || prompt.includes('台北')) {
    return ['留在台北維持現狀', '搬回南部遠距工作'];
  }
  if (prompt.includes('合夥') || prompt.includes('創業') || prompt.includes('分歧')) {
    return ['深入溝通重訂合作規則', '體面退出合夥專注主業'];
  }
  return ['維持現有路徑（方案 A）', '嘗試新的改變（方案 B）'];
}

export function generateDemoGuidedResponse(
  session: DecisionSession,
  userMessage: string,
  action: UserControlAction
): GuidedAiResponse {
  const phase = session.currentPhase;
  const [optA, optB] = extractTopicOptions(session.initialPrompt);
  const assistantTurnsInPhase = session.messages.filter(
    (m) => m.role === 'assistant' && m.phase === phase
  ).length;

  if (action === 'why') {
    return {
      phase,
      role: 'Explorer',
      framework: '透明化說明',
      question:
        '提出上一個問題，是為了確認這個考量究竟來自「你自己的真實需求」還是「短期焦慮或外部期待」。若你願意，請告訴我：如果這個顧慮不存在，你的直覺會傾向哪一邊？',
      questionPurpose: '向你說明提問背後的決策假設，確保你掌握思考主動權。',
      questionOptions: [
        `直覺傾向「${optA}」`,
        `直覺傾向「${optB}」`,
        '兩邊都各有吸引點，很難選',
      ],
      allowMultiple: false,
    };
  }

  if (action === 'devils_advocate') {
    return {
      phase,
      role: "Devil's Advocate",
      framework: '反方觀點檢驗',
      question:
        '讓我從反方角度提出一個尖銳假設：如果我們現在擔心的「風險」，其實被過度放大，反而是為了替「維持現狀的舒適感」找合理理由呢？這兩個選擇中，哪一個若錯過了在五年後會讓你更後悔？',
      questionPurpose: '透過反方視角測試現有偏好是否源自損失趨避偏誤。',
      questionOptions: [
        `錯過「${optB}」會更後悔`,
        `錯過「${optA}」的穩定才可惜`,
        '其實我對兩者的實際風險都還不夠了解',
      ],
      allowMultiple: false,
      epistemicUpdates: [
        { text: '可能存在因熟悉現狀而產生的現狀偏誤（Status Quo Bias）', kind: 'assumption' },
      ],
    };
  }

  if (action === 'summarize') {
    return {
      phase,
      role: 'Synthesizer',
      framework: '階段性摘要',
      question: '右側工作板已同步更新目前的脈絡。請確認是否有需要修正的地方；若無誤，你可以點擊下方按鈕進入下一階段，或補充你最想討論的細節。',
      questionPurpose: '協助你核對目前共構的理解是否準確。',
      questionOptions: [
        '右側摘要大致準確，可以繼續往下',
        '我有想補充或修正的條件',
      ],
      allowMultiple: false,
      phaseReadyToAdvance: true,
      phaseSummary: `目前已完成「${session.problemStatement || session.initialPrompt.slice(0, 28)}」的階段性整理，右側已列出初步事實、假設與選項。`,
      suggestedNextPhase: getNextPhase(phase),
    };
  }

  switch (phase) {
    case 'problem_discovery': {
      if (assistantTurnsInPhase === 0) {
        return {
          phase: 'problem_discovery',
          role: 'Explorer',
          framework: 'Minerva 思考架構（參考框架）',
          question:
            '我們先不急著二選一。從你的敘述中，我先初步拆解了現況與兩難。在「不可妥協的限制（Constraints）」方面，未來 1 年內有哪些底線是你絕對不能接受犧牲的？',
          questionPurpose: '先確立不可妥協的底線，避免後續比較出看似划算卻無法接受的方案。',
          questionOptions: [
            '最低生活費與經濟安全線',
            '身心健康與基本作息時間',
            '與家人／重要關係的相處品質',
            '未來 1–2 年仍保有轉圜餘地',
          ],
          allowMultiple: true,
          problemStatement: `在「${optA}」與「${optB}」之間，尋找兼顧核心需求與可承受風險的決策路徑`,
          minerva: {
            currentState: session.initialPrompt,
            goal: '找到符合長期方向且風險可控的決定',
            obstacles: '資訊不對稱與對未來不確定性的擔憂',
            constraints: '待你確認不可妥協的底線條件',
          },
          newOptions: [
            {
              title: optA,
              pros: ['可預期性較高', '既有資源與人脈可延續'],
              cons: ['邊際成長可能趨緩'],
              reversibility: 'high',
            },
            {
              title: optB,
              pros: ['潛在成長幅度與新體驗較高'],
              cons: ['伴隨適應期與不確定風險'],
              reversibility: 'medium',
            },
          ],
          epistemicUpdates: [
            { text: `目前主要考慮的兩個方向為「${optA}」與「${optB}」`, kind: 'fact' },
            { text: '新選擇帶來的機會是否大於轉換成本，目前尚未驗證', kind: 'unknown' },
          ],
        };
      }
      return {
        phase: 'problem_discovery',
        role: 'Explorer',
        framework: 'Minerva 思考架構（參考框架）',
        question:
          '我已將你提到的條件更新至右側的「Minerva 問題拆解」與「問題定義」。你可以直接點擊右側文字微調；確認無誤後，我們就可以進入「探索自我價值觀」。',
        questionPurpose: '確認問題定義是否真正對準你想解決的痛點。',
        questionOptions: [
          '問題定義符合現況，準備探索價值觀',
          '我還想再補充一個背景限制',
        ],
        allowMultiple: false,
        phaseReadyToAdvance: true,
        phaseSummary: '已完成現況、目標、障礙與限制的初步拆解，並建立基準選項。',
        suggestedNextPhase: 'self_discovery',
        minerva: {
          constraints: userMessage.trim() || '重視基本生活穩定度與可控風險',
        },
        epistemicUpdates: [
          { text: `底線條件：${userMessage.slice(0, 48)}`, kind: 'fact' },
        ],
      };
    }

    case 'self_discovery': {
      if (assistantTurnsInPhase === 0) {
        return {
          phase: 'self_discovery',
          role: 'Explorer',
          framework: '蘇格拉底式提問',
          question:
            '如果完全不需要向家人、朋友或同儕交代，也不考慮外界眼光，單純問你自己在未來 2 年最想體驗或累積什麼，哪一個價值最接近你心裡真正想要的？',
          questionPurpose: '剝離外在期待與社會比較，找出真正屬於你的內在價值排序。',
          questionOptions: [
            '專業能力的快速突破與自主權',
            '生活餘裕、穩定感與可控節奏',
            '探索未知世界與累積不同人生體驗',
            '深耕有信任感的人際與合作關係',
          ],
          allowMultiple: true,
          newValues: [
            { label: '長期能力累積與自主性', priority: 'core', nonNegotiable: false },
            { label: '財務安全感與心理餘裕', priority: 'important', nonNegotiable: true },
          ],
        };
      }
      return {
        phase: 'self_discovery',
        role: 'Explorer',
        framework: '蘇格拉底式提問',
        question:
          '這點非常關鍵！我已將你的核心價值整理到右側「個人價值觀」區塊，你可以點擊確認或補充權重。接下來我們進入 WRAP 框架，一起找看看有沒有 A 與 B 之外的第三種可能。',
        questionPurpose: '收斂核心價值並準備跳脫二元對立框架。',
        questionOptions: [
          '價值觀已對齊，進入盲點探索',
          '我想區分哪些是外部壓力而非自身期待',
        ],
        allowMultiple: false,
        phaseReadyToAdvance: true,
        phaseSummary: '已辨識核心價值觀與外在壓力來源，接下來將運用 WRAP 擴展選項並檢驗假設。',
        suggestedNextPhase: 'blind_spot_discovery',
        newValues: [
          {
            label: userMessage.slice(0, 26) || '內在成長與生活掌控感',
            priority: 'core',
            nonNegotiable: false,
          },
        ],
        epistemicUpdates: [
          { text: `個人核心重視：${userMessage.slice(0, 45)}`, kind: 'fact' },
        ],
      };
    }

    case 'blind_spot_discovery': {
      if (assistantTurnsInPhase === 0) {
        return {
          phase: 'blind_spot_discovery',
          role: 'Challenger',
          framework: 'WRAP 決策框架（Widen & Reality-Test）',
          question:
            '很多決策卡關是因為我們陷入「非 A 即 B」的窄框架。如果存在一個「低成本試水溫」的第三選項（例如先用兼職／短期試行／談判折衷條件來驗證），你覺得最大的阻力或未驗證假設是什麼？',
          questionPurpose: '擴大選項集合（Widen Options）並把隱含猜測轉為可驗證的假設。',
          questionOptions: [
            '擔心時間與精力無法同時兼顧',
            '其實從未實際詢問過對方是否接受折衷條件',
            '害怕錯過這次就再也沒有機會（稀缺假設）',
            '低成本試行確實可行，值得納入比較',
          ],
          allowMultiple: false,
          newOptions: [
            {
              title: '低成本試行 / 階段性折衷方案（選項 C）',
              pros: ['大幅降低不可逆風險', '能取得真實一手回饋'],
              cons: ['短期需要同時協調時間與精力'],
              shortTermImpact: '需額外投入溝通或時間成本測試可行性',
              longTermImpact: '無論結果如何，都能帶著實證資訊做決定',
              reversibility: 'high',
              worstCase: '測試期發現不適合，但仍保有原本退路',
            },
          ],
          epistemicUpdates: [
            { text: '預設「只能二選一，沒有中間談判或試行空間」', kind: 'assumption' },
            { text: '尚未與關鍵利害關係人或第一線人士確認實際條件', kind: 'unknown' },
          ],
        };
      }
      return {
        phase: 'blind_spot_discovery',
        role: 'Challenger',
        framework: 'WRAP 決策框架（Attain Distance & Prepare）',
        question:
          '很有洞察力的回答。右側已將這個盲點標記為「假設 / 未知」。我們準備進入全局分析，同時評估短期與長期代價。',
        questionPurpose: '完成盲點與替代方案盤點，準備進入風險與機會分析。',
        questionOptions: [
          '進入全局風險與機會分析',
          '再多檢查一個可能忽略的偏誤',
        ],
        allowMultiple: false,
        phaseReadyToAdvance: true,
        phaseSummary: '已納入折衷替代方案並辨識出關鍵未驗證假設。',
        suggestedNextPhase: 'holistic_analysis',
        epistemicUpdates: [
          { text: `待驗證關鍵條件：${userMessage.slice(0, 45)}`, kind: 'assumption' },
        ],
      };
    }

    case 'holistic_analysis': {
      return {
        phase: 'holistic_analysis',
        role: 'Strategist',
        framework: '全局影響分析（Holistic Analysis）',
        question:
          '從全局來看：如果選了你目前較心動的方案，但 6 個月後最壞的情況真的發生了，你的「停損機制」或目前最需要補強的外部資訊是什麼？',
        questionPurpose: '評估最壞情境承受度、決策可逆性與高價值未知資訊。',
        questionOptions: [
          '先預留 6 個月以上緊急預備金作停損',
          '向有經驗的過來人打聽真實工作／生活狀態',
          '設定明確的 3 個月檢核點，不適合就撤回',
          '與重要利害關係人先對齊預期再行動',
        ],
        allowMultiple: true,
        phaseReadyToAdvance: assistantTurnsInPhase >= 1,
        phaseSummary:
          assistantTurnsInPhase >= 1
            ? '已完成各方案短長期影響與停損條件檢視，可進入 MCDA 量化權重比較。'
            : undefined,
        suggestedNextPhase: assistantTurnsInPhase >= 1 ? 'rational_evaluation' : undefined,
        epistemicUpdates: [
          { text: '各方案皆有不同程度的時間機會成本，需搭配退路評估', kind: 'inference' },
        ],
      };
    }

    case 'rational_evaluation': {
      const optC = '低成本試行 / 階段性折衷方案（選項 C）';
      return {
        phase: 'rational_evaluation',
        role: 'Strategist',
        framework: 'MCDA 多準則決策分析',
        question:
          '我已幫你在右側「Analysis / MCDA」面板建立了一組暫定準則與 1–5 分初步估計。試著拖動右側權重滑桿觀察排名變化後，你目前覺得哪個結果最貼近真實感受？',
        questionPurpose: '透過敏感度分析檢驗主觀偏好與量化排序之間是否一致。',
        questionOptions: [
          `矩陣結果符合直覺，傾向「${optC}」`,
          `調整權重後仍傾向「${optA}」`,
          `調整權重後仍傾向「${optB}」`,
          '分數很接近，需要進入最終反思權衡',
        ],
        allowMultiple: false,
        phaseReadyToAdvance: true,
        phaseSummary: 'MCDA 權重矩陣與即時圖表已就緒，可進入最終決策反思與報告產出。',
        suggestedNextPhase: 'decision_reflection',
        mcdaSuggestion: {
          criteria: [
            { name: '長期成長潛力', weight: 30 },
            { name: '符合個人價值與興趣', weight: 25 },
            { name: '財務與生活安全感', weight: 25 },
            { name: '決策可逆性與風險控管', weight: 20 },
          ],
          scores: [
            { optionTitle: optA, criterionName: '長期成長潛力', score: 3, rationale: '穩定但上升曲線較平緩' },
            { optionTitle: optA, criterionName: '符合個人價值與興趣', score: 3, rationale: '維持安全但熱情有限' },
            { optionTitle: optA, criterionName: '財務與生活安全感', score: 5, rationale: '高度可預期與穩定' },
            { optionTitle: optA, criterionName: '決策可逆性與風險控管', score: 4, rationale: '風險低但機會成本隨時間增加' },
            { optionTitle: optB, criterionName: '長期成長潛力', score: 5, rationale: '高挑戰帶來大幅度突破空間' },
            { optionTitle: optB, criterionName: '符合個人價值與興趣', score: 4, rationale: '較貼近自我探索方向' },
            { optionTitle: optB, criterionName: '財務與生活安全感', score: 2, rationale: '短期波動與不確定性高' },
            { optionTitle: optB, criterionName: '決策可逆性與風險控管', score: 2, rationale: '轉換成本高，回頭不易' },
            { optionTitle: optC, criterionName: '長期成長潛力', score: 4, rationale: '保留向上空間同時累積實證' },
            { optionTitle: optC, criterionName: '符合個人價值與興趣', score: 4, rationale: '兼顧探索與自主節奏' },
            { optionTitle: optC, criterionName: '財務與生活安全感', score: 4, rationale: '保留核心安全網' },
            { optionTitle: optC, criterionName: '決策可逆性與風險控管', score: 5, rationale: '最容易調整或撤回' },
          ],
        },
      };
    }

    case 'decision_reflection':
    default: {
      return {
        phase: 'decision_reflection',
        role: 'Synthesizer',
        framework: '決策整合與行動反思',
        question:
          '經過這幾輪拆解與檢驗，你現在傾向做什麼決定？（也可以選擇「暫不決定，先驗證特定資訊」）。確認後，點擊右上角的「產出報告」，就能檢視完整 9 大區塊決策報告並正式記錄你的最終選擇。',
        questionPurpose: '將最終判斷權交還給你，並把思考轉化為具體可執行的下一步。',
        questionOptions: [
          `傾向選擇「${optA}」`,
          `傾向選擇「${optB}」`,
          '傾向先用折衷／試行方案測試',
          '暫不決定，先驗證關鍵未知資訊',
        ],
        allowMultiple: false,
        phaseReadyToAdvance: false,
      };
    }
  }
}

export function generateDemoBaselineResponse(
  session: DecisionSession,
  userMessage: string
): string {
  const [optA, optB] = extractTopicOptions(session.initialPrompt);
  const turnCount = session.messages.filter((m) => m.role === 'assistant').length;
  if (turnCount === 0) {
    return `針對你的問題，我為你快速整理兩個主要方向的利弊分析與建議：

1. **選擇「${optA}」**
   - **優點：** 風險可控、資源明確，短期內生活與經濟節奏穩定。
   - **缺點：** 可能錯失成長跳躍的窗口期，長期容易陷入舒適圈。

2. **選擇「${optB}」**
   - **優點：** 視野與成長上限更高，能快速累積不一樣的經驗。
   - **缺點：** 需要承擔短期不確定性與較高的適應壓力。

**綜合建議：** 如果你目前沒有迫切的經濟壓力，建議優先評估「${optB}」是否能帶來 2–3 年後的關鍵優勢；若目前首重穩定累積，則可先選擇「${optA}」，半年後再重新檢視。你有哪一塊風險最擔心嗎？`;
  }

  return `了解你的考量（「${userMessage.slice(0, 40)}」）。如果是這樣的話，建議可以採取**設定明確檢核點**的做法：先把你最在意的那項風險列成具體指標，設一個 1–2 週的查證期限。若條件符合預期就果斷推進，若不如預期就保留安全選項。這樣能最快做出不後悔的決定。`;
}

export function generateDemoReport(session: DecisionSession): DecisionReport {
  const options =
    session.options.length > 0
      ? session.options
      : [
          {
            id: 'fallback-a',
            title: '維持現狀方案',
            pros: ['可控性高'],
            cons: ['成長可能受限'],
            shortTermImpact: '低變動壓力',
            longTermImpact: '穩定但可能錯失新機會',
            reversibility: 'high' as const,
            worstCase: '長期產生停滯感',
            confirmed: false,
            source: 'ai' as const,
          },
        ];

  return {
    generatedAt: Date.now(),
    problemDefinition:
      session.problemStatement || session.initialPrompt || '釐清重要人生選擇的權衡與行動路徑',
    personalValues:
      session.values.length > 0
        ? session.values.map(
            (v) => `${v.label}${v.nonNegotiable ? '（不可妥協底線）' : ''}`
          )
        : ['長期成長與自主性', '可控風險與生活安全感'],
    keyAssumptions:
      session.epistemicItems.length > 0
        ? session.epistemicItems.map((e) => ({ text: e.text, kind: e.kind }))
        : [{ text: '核心外部條件尚待進一步向相關對象查證', kind: 'unknown' }],
    alternativeOptions: options.map((o) => ({
      title: o.title,
      origin: o.source === 'user' ? '使用者提出 / 編輯' : '對話發掘整理',
    })),
    riskOpportunityAnalysis: options.map((o) => ({
      optionTitle: o.title,
      opportunities: o.pros.length ? o.pros : ['延續既有優勢與可能性'],
      risks: o.cons.length ? o.cons : ['存在機會成本與未知變數'],
      shortTerm: o.shortTermImpact || '短期需投入適應或溝通成本',
      longTerm: o.longTermImpact || '將塑造未來 1–3 年的資源配置',
      reversibility:
        o.reversibility === 'high'
          ? '高'
          : o.reversibility === 'medium'
            ? '中'
            : o.reversibility === 'low'
              ? '低'
              : '未知',
    })),
    decisionMatrixSummary:
      session.mcda.criteria.length > 0
        ? `已依據 ${session.mcda.criteria.length} 項準則（${session.mcda.criteria
            .map((c) => `${c.name} ${c.weight}%`)
            .join('、')}）進行加權比較，請留意權重變化對排名的敏感度影響。`
        : '本次主要以定性價值權衡與風險比較為主，尚可補充 MCDA 量化評分。',
    aiRecommendation: {
      conditionalAdvice:
        '若你目前最重視降低不可逆風險並獲取真實資訊，優先考慮採取「小步試行或談判折衷方案」；若你確認底線安全無虞且渴望突破，則可傾向高成長選項。',
      reasonsFor: [
        '能先驗證關鍵未知假設，避免僅憑推測下注',
        '保留調整彈性，降低單次選擇錯誤的代價',
      ],
      reasonsAgainst: [
        '折衷或緩進路線可能錯失少數窗口期紅利',
        '需要額外花心力溝通或同時維持雙線準備',
      ],
      uncertainties: session.epistemicItems
        .filter((e) => e.kind === 'unknown' || e.kind === 'assumption')
        .map((e) => e.text)
        .slice(0, 4),
    },
    actionPlan: {
      nextSteps: [
        '列出未來 7 天內能取得第一手事實的 1–2 位關鍵對象並約談',
        '設定決策截止日期與明確的停損/檢核條件',
      ],
      infoToVerify: session.epistemicItems
        .filter((e) => e.kind === 'unknown')
        .map((e) => e.text)
        .slice(0, 3),
      revisitCondition: '當關鍵財務底線、合作承諾或外部時程發生變化時，重新檢視此報告。',
    },
  };
}

function getNextPhase(current: PhaseId): PhaseId {
  const order: PhaseId[] = [
    'problem_discovery',
    'self_discovery',
    'blind_spot_discovery',
    'holistic_analysis',
    'rational_evaluation',
    'decision_reflection',
  ];
  const idx = order.indexOf(current);
  return idx >= 0 && idx < order.length - 1 ? order[idx + 1] : 'decision_reflection';
}
