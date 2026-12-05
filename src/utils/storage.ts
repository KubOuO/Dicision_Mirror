import { DEFAULT_API_SETTINGS } from '../constants/decisionConfig';
import type { ApiSettings, DecisionSession, SessionMode } from '../types/decision';

const SESSIONS_KEY = 'decision_mirror_sessions_v1';
const SETTINGS_KEY = 'decision_mirror_api_settings_v1';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function loadSessions(): DecisionSession[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSessions(sessions: DecisionSession[]): void {
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function upsertSession(session: DecisionSession): DecisionSession[] {
  const sessions = loadSessions();
  const idx = sessions.findIndex((s) => s.id === session.id);
  const updated = { ...session, updatedAt: Date.now() };
  if (idx >= 0) {
    sessions[idx] = updated;
  } else {
    sessions.unshift(updated);
  }
  saveSessions(sessions);
  return sessions;
}

export function deleteSessionById(id: string): DecisionSession[] {
  const filtered = loadSessions().filter((s) => s.id !== id);
  saveSessions(filtered);
  return filtered;
}

export function loadApiSettings(): ApiSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_API_SETTINGS;
    return { ...DEFAULT_API_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_API_SETTINGS;
  }
}

export function saveApiSettings(settings: ApiSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

export function createNewSession(prompt: string, mode: SessionMode): DecisionSession {
  const cleanPrompt = prompt.trim();
  const title =
    cleanPrompt.length > 36 ? `${cleanPrompt.slice(0, 36)}…` : cleanPrompt || '未命名決策';
  const now = Date.now();
  return {
    id: uid('dec'),
    title,
    initialPrompt: cleanPrompt,
    mode,
    createdAt: now,
    updatedAt: now,
    currentPhase: 'problem_discovery',
    messages: [
      {
        id: uid('msg'),
        role: 'user',
        content: cleanPrompt,
        timestamp: now,
        phase: 'problem_discovery',
      },
    ],
    problemStatement: '',
    problemConfirmed: false,
    minerva: {
      currentState: '',
      goal: '',
      obstacles: '',
      constraints: '',
    },
    values: [],
    options: [],
    epistemicItems: [],
    mcda: {
      criteria: [],
      scores: {},
    },
    finalDecision: {
      status: 'undecided',
      customDecisionText: '',
      rationale: '',
    },
  };
}
