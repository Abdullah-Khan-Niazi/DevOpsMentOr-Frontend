import type { QuizAnswerDraft } from './QuestionResponses';

const PREFIX = 'star-dust:quiz-draft:';

function keyOf(attemptId: number, questionId: number): string {
  return `${PREFIX}${attemptId}:${questionId}`;
}

function storage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Draft of one question saved in this tab's session; null when none, unreadable or not a draft. */
export function loadDraft(attemptId: number, questionId: number): QuizAnswerDraft | null {
  const raw = storage()?.getItem(keyOf(attemptId, questionId));
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === 'object' && parsed !== null && 'kind' in parsed) {
      return parsed as QuizAnswerDraft;
    }
  } catch {
    // A corrupt entry is treated as no draft.
  }
  return null;
}

export function saveDraft(attemptId: number, questionId: number, draft: QuizAnswerDraft): void {
  if (draft.kind === 'check') return;
  try {
    storage()?.setItem(keyOf(attemptId, questionId), JSON.stringify(draft));
  } catch {
    // Storage full or blocked: drafts then live in memory only.
  }
}

/** Drops every saved draft of an attempt (it was completed). */
export function clearAttemptDrafts(attemptId: number): void {
  const store = storage();
  if (!store) return;
  const prefix = `${PREFIX}${attemptId}:`;
  const stale: string[] = [];
  for (let i = 0; i < store.length; i += 1) {
    const key = store.key(i);
    if (key?.startsWith(prefix)) stale.push(key);
  }
  stale.forEach((key) => store.removeItem(key));
}
