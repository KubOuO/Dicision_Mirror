export type SessionMode = 'guided' | 'baseline';

export type PhaseId =
  | 'problem_discovery'
  | 'self_discovery'
  | 'blind_spot_discovery'
  | 'holistic_analysis'
  | 'rational_evaluation'
  | 'decision_reflection';

export type AiRole =
  | 'Explorer'
  | 'Challenger'
  | "Devil's Advocate"
  | 'Strategist'
  | 'Synthesizer';

export type EpistemicKind = 'fact' | 'assumption' | 'inference' | 'unknown';

export interface MinervaBreakdown {
  currentState: string;
  goal: string;
  obstacles: string;
  constraints: string;
}

export interface ValueItem {
  id: string;
  label: string;
  priority: 'core' | 'important' | 'nice_to_have';
  nonNegotiable?: boolean;
  confirmed: boolean;
  source: 'ai' | 'user';
}

export interface OptionItem {
  id: string;
  title: string;
  pros: string[];
  cons: string[];
  shortTermImpact: string;
  longTermImpact: string;
  reversibility: 'high' | 'medium' | 'low' | 'unknown';
  worstCase: string;
  confirmed: boolean;
  source: 'ai' | 'user';
}

export interface EpistemicItem {
  id: string;
  text: string;
  kind: EpistemicKind;
  confirmed: boolean;
  source: 'ai' | 'user';
}

export interface McdaCriterion {
  id: string;
  name: string;
  weight: number; // 0-100, normalized when computing
}

export interface McdaScoreCell {
  score: number; // 1-5
  rationale: string;
  source: 'ai_tentative' | 'user_confirmed';
}

export interface McdaMatrix {
  criteria: McdaCriterion[];
  // scores[optionId][criterionId]
  scores: Record<string, Record<string, McdaScoreCell>>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  phase?: PhaseId;
  aiRole?: AiRole;
  framework?: string;
  questionPurpose?: string;
  questionOptions?: string[];
  allowMultiple?: boolean;
  phaseSuggestion?: {
    summary: string;
    nextPhase: PhaseId;
  };
  skipped?: boolean;
}

export interface FinalDecision {
  status: 'undecided' | 'decided' | 'deferred';
  chosenOptionId?: string;
  customDecisionText: string;
  rationale: string;
  decidedAt?: number;
}

export interface DecisionReport {
  generatedAt: number;
  problemDefinition: string;
  personalValues: string[];
  keyAssumptions: {
    text: string;
    kind: EpistemicKind;
  }[];
  alternativeOptions: {
    title: string;
    origin: string;
  }[];
  riskOpportunityAnalysis: {
    optionTitle: string;
    opportunities: string[];
    risks: string[];
    shortTerm: string;
    longTerm: string;
    reversibility: string;
  }[];
  decisionMatrixSummary: string;
  aiRecommendation: {
    conditionalAdvice: string;
    reasonsFor: string[];
    reasonsAgainst: string[];
    uncertainties: string[];
  };
  actionPlan: {
    nextSteps: string[];
    infoToVerify: string[];
    revisitCondition: string;
  };
}

export interface DecisionSession {
  id: string;
  title: string;
  initialPrompt: string;
  mode: SessionMode;
  createdAt: number;
  updatedAt: number;
  currentPhase: PhaseId;
  messages: ChatMessage[];
  problemStatement: string;
  problemConfirmed: boolean;
  minerva: MinervaBreakdown;
  values: ValueItem[];
  options: OptionItem[];
  epistemicItems: EpistemicItem[];
  mcda: McdaMatrix;
  report?: DecisionReport;
  finalDecision: FinalDecision;
}

export type ApiProvider = 'demo' | 'gemini' | 'openai';

export interface ApiSettings {
  provider: ApiProvider;
  apiKey: string;
  baseUrl: string;
  model: string;
}

export interface GuidedAiResponse {
  phase: PhaseId;
  role: AiRole;
  framework: string;
  question: string;
  questionPurpose: string;
  questionOptions?: string[];
  allowMultiple?: boolean;
  phaseReadyToAdvance?: boolean;
  phaseSummary?: string;
  suggestedNextPhase?: PhaseId;
  problemStatement?: string;
  minerva?: Partial<MinervaBreakdown>;
  newValues?: { label: string; priority?: 'core' | 'important' | 'nice_to_have'; nonNegotiable?: boolean }[];
  newOptions?: {
    title: string;
    pros?: string[];
    cons?: string[];
    shortTermImpact?: string;
    longTermImpact?: string;
    reversibility?: 'high' | 'medium' | 'low' | 'unknown';
    worstCase?: string;
  }[];
  epistemicUpdates?: { text: string; kind: EpistemicKind }[];
  mcdaSuggestion?: {
    criteria?: { name: string; weight: number }[];
    scores?: { optionTitle: string; criterionName: string; score: number; rationale: string }[];
  };
}
