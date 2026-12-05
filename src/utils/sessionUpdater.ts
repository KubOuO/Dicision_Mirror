import type {
  DecisionSession,
  EpistemicItem,
  GuidedAiResponse,
  McdaCriterion,
  McdaScoreCell,
  OptionItem,
  ValueItem,
} from '../types/decision';
import { uid } from './storage';

export function mergeGuidedResponseIntoSession(
  session: DecisionSession,
  res: GuidedAiResponse
): DecisionSession {
  const next = { ...session };

  // Update problem statement only if user hasn't explicitly locked it
  if (res.problemStatement && !next.problemConfirmed) {
    next.problemStatement = res.problemStatement;
  }

  // Merge Minerva fields cleanly
  if (res.minerva) {
    next.minerva = {
      currentState: res.minerva.currentState || next.minerva.currentState,
      goal: res.minerva.goal || next.minerva.goal,
      obstacles: res.minerva.obstacles || next.minerva.obstacles,
      constraints: res.minerva.constraints || next.minerva.constraints,
    };
  }

  // Merge new values (avoid exact duplicate labels)
  if (Array.isArray(res.newValues) && res.newValues.length > 0) {
    const existing = new Set(next.values.map((v) => v.label.trim().toLowerCase()));
    const additions: ValueItem[] = res.newValues
      .filter((v) => v.label && !existing.has(v.label.trim().toLowerCase()))
      .map((v) => ({
        id: uid('val'),
        label: v.label.trim(),
        priority: v.priority || 'important',
        nonNegotiable: Boolean(v.nonNegotiable),
        confirmed: false,
        source: 'ai',
      }));
    next.values = [...next.values, ...additions];
  }

  // Merge options (enrich existing or append new)
  if (Array.isArray(res.newOptions) && res.newOptions.length > 0) {
    const updatedOptions = [...next.options];
    for (const incoming of res.newOptions) {
      if (!incoming.title) continue;
      const idx = updatedOptions.findIndex(
        (o) => o.title.trim().toLowerCase() === incoming.title.trim().toLowerCase()
      );
      if (idx >= 0) {
        const cur = updatedOptions[idx];
        if (!cur.confirmed) {
          updatedOptions[idx] = {
            ...cur,
            pros: incoming.pros?.length ? incoming.pros : cur.pros,
            cons: incoming.cons?.length ? incoming.cons : cur.cons,
            shortTermImpact: incoming.shortTermImpact || cur.shortTermImpact,
            longTermImpact: incoming.longTermImpact || cur.longTermImpact,
            reversibility: incoming.reversibility || cur.reversibility,
            worstCase: incoming.worstCase || cur.worstCase,
          };
        }
      } else {
        const item: OptionItem = {
          id: uid('opt'),
          title: incoming.title.trim(),
          pros: incoming.pros || [],
          cons: incoming.cons || [],
          shortTermImpact: incoming.shortTermImpact || '',
          longTermImpact: incoming.longTermImpact || '',
          reversibility: incoming.reversibility || 'unknown',
          worstCase: incoming.worstCase || '',
          confirmed: false,
          source: 'ai',
        };
        updatedOptions.push(item);
      }
    }
    next.options = updatedOptions;
  }

  // Merge epistemic items
  if (Array.isArray(res.epistemicUpdates) && res.epistemicUpdates.length > 0) {
    const existing = new Set(next.epistemicItems.map((e) => e.text.trim().toLowerCase()));
    const additions: EpistemicItem[] = res.epistemicUpdates
      .filter((e) => e.text && !existing.has(e.text.trim().toLowerCase()))
      .map((e) => ({
        id: uid('epi'),
        text: e.text.trim(),
        kind: e.kind || 'assumption',
        confirmed: false,
        source: 'ai',
      }));
    next.epistemicItems = [...next.epistemicItems, ...additions];
  }

  // Merge MCDA suggestion if criteria are empty or suggested
  if (res.mcdaSuggestion) {
    const criteria = [...next.mcda.criteria];
    const scores: Record<string, Record<string, McdaScoreCell>> = { ...next.mcda.scores };

    if (Array.isArray(res.mcdaSuggestion.criteria) && criteria.length === 0) {
      for (const c of res.mcdaSuggestion.criteria) {
        if (!c.name) continue;
        const crit: McdaCriterion = {
          id: uid('crit'),
          name: c.name.trim(),
          weight: Number.isFinite(c.weight) ? c.weight : 25,
        };
        criteria.push(crit);
      }
    }

    if (Array.isArray(res.mcdaSuggestion.scores)) {
      for (const sc of res.mcdaSuggestion.scores) {
        const opt = next.options.find(
          (o) =>
            o.title.trim().toLowerCase() === sc.optionTitle.trim().toLowerCase() ||
            o.title.includes(sc.optionTitle) ||
            sc.optionTitle.includes(o.title)
        );
        const crit = criteria.find(
          (c) =>
            c.name.trim().toLowerCase() === sc.criterionName.trim().toLowerCase() ||
            c.name.includes(sc.criterionName)
        );
        if (!opt || !crit) continue;
        const existingCell = scores[opt.id]?.[crit.id];
        if (existingCell?.source === 'user_confirmed') continue;
        scores[opt.id] = {
          ...(scores[opt.id] || {}),
          [crit.id]: {
            score: Math.min(5, Math.max(1, Math.round(sc.score || 3))),
            rationale: sc.rationale || '',
            source: 'ai_tentative',
          },
        };
      }
    }

    next.mcda = { criteria, scores };
  }

  return next;
}
