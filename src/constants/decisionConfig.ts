import type { ApiSettings, EpistemicKind, PhaseId } from '../types/decision';

export interface PhaseMeta {
  id: PhaseId;
  step: number;
  label: string;
  enLabel: string;
  framework: string;
  badgeClass: string;
  dotClass: string;
}

export const PHASES: PhaseMeta[] = [
  {
    id: 'problem_discovery',
    step: 1,
    label: '釐清問題',
    enLabel: 'Problem',
    framework: 'Minerva',
    badgeClass: 'bg-sky-50 text-sky-700 border-sky-200',
    dotClass: 'bg-sky-500',
  },
  {
    id: 'self_discovery',
    step: 2,
    label: '探索自我',
    enLabel: 'Values',
    framework: 'Socratic',
    badgeClass: 'bg-violet-50 text-violet-700 border-violet-200',
    dotClass: 'bg-violet-500',
  },
  {
    id: 'blind_spot_discovery',
    step: 3,
    label: '發掘盲點',
    enLabel: 'Blind Spots',
    framework: 'WRAP',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    dotClass: 'bg-amber-500',
  },
  {
    id: 'holistic_analysis',
    step: 4,
    label: '全局分析',
    enLabel: 'Holistic',
    framework: 'Holistic',
    badgeClass: 'bg-teal-50 text-teal-700 border-teal-200',
    dotClass: 'bg-teal-500',
  },
  {
    id: 'rational_evaluation',
    step: 5,
    label: '理性比較',
    enLabel: 'MCDA',
    framework: 'MCDA',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    dotClass: 'bg-indigo-500',
  },
  {
    id: 'decision_reflection',
    step: 6,
    label: '決策反思',
    enLabel: 'Reflection',
    framework: 'Synthesis',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotClass: 'bg-emerald-500',
  },
];

export const MAX_QUESTIONS_PER_PHASE = 5;

export const NEXT_PHASE_MAP: Partial<Record<PhaseId, PhaseId>> = {
  problem_discovery: 'self_discovery',
  self_discovery: 'blind_spot_discovery',
  blind_spot_discovery: 'holistic_analysis',
  holistic_analysis: 'rational_evaluation',
  rational_evaluation: 'decision_reflection',
};

export const PHASE_MAP: Record<PhaseId, PhaseMeta> = PHASES.reduce(
  (acc, phase) => {
    acc[phase.id] = phase;
    return acc;
  },
  {} as Record<PhaseId, PhaseMeta>
);

export const EPISTEMIC_META: Record<
  EpistemicKind,
  { label: string; badgeClass: string; borderClass: string }
> = {
  fact: {
    label: '事實',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    borderClass: 'border-l-emerald-500',
  },
  assumption: {
    label: '假設',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    borderClass: 'border-l-amber-500',
  },
  inference: {
    label: '推論',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    borderClass: 'border-l-indigo-500',
  },
  unknown: {
    label: '未知',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
    borderClass: 'border-l-rose-500',
  },
};

export const SCENARIO_EXAMPLES = [
  {
    category: '職涯選擇',
    title: '是否離開穩定大廠，加入早期新創？',
    prompt:
      '我在目前的大公司工作三年，薪資穩定但覺得成長趨緩。最近收到一家早期 AI 新創的邀請，給的職責更大但公司跑道只有 18 個月，我不知道該不該轉職。',
  },
  {
    category: '學業規劃',
    title: '畢業後直接就業，還是出國攻讀碩博？',
    prompt:
      '今年即將大學畢業，我同時拿到國內不錯的工程師 offer，也在考慮申請明年秋季出國念研究所。家裡經濟支援有限，但又怕現在不出去以後更難有時間。',
  },
  {
    category: '生活選擇',
    title: '留在台北工作，還是搬回南部遠距生活？',
    prompt:
      '公司開放部分遠距，我在考慮是否退掉台北高房租的租屋處搬回台南住，可以多陪家人並存更多錢，但又擔心與團隊脫節影響升遷。',
  },
  {
    category: '人際關係',
    title: '合夥創業理念出現分歧，該溝通還是退出？',
    prompt:
      '我和大學好友一起做副業半年，最近對產品方向與分潤比例看法差很多。我不想傷了十年交情，但繼續妥協又讓我每天都很內耗。',
  },
];

export const DEFAULT_API_SETTINGS: ApiSettings = {
  provider: 'demo',
  apiKey: '',
  baseUrl: 'https://api.openai.com/v1',
  model: '',
};
