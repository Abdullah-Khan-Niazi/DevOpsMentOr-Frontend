import type { LearnerQuizQuestionDto, QuizCorrectAnswerDto } from '@/features/progress/types';

// Plain-text lines for a learner's response and for the correct answer of one question. Shared by
// the answer feedback panel and the review, so both read the same way for every question type.

/** Option texts and bucket labels of one question, keyed for the line builders. */
export interface Labels {
  answer: (answerId: number) => string;
  bucket: (bucket: number) => string;
}

export function labelsFor(question: LearnerQuizQuestionDto | undefined): Labels {
  const texts = new Map(question?.options.map((option) => [option.answerId, option.answerText]));
  const buckets = question?.buckets ?? [];
  return {
    answer: (answerId) => texts.get(answerId) ?? `Answer ${answerId}`,
    bucket: (bucket) => buckets[bucket - 1] ?? `bucket ${bucket}`,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numbersOf(value: unknown): number[] {
  return Array.isArray(value)
    ? value.filter((item): item is number => typeof item === 'number')
    : [];
}

function parseJsonRecord(value: string): Record<string, unknown> | null {
  if (!value.trimStart().startsWith('{')) return null;
  try {
    const parsed: unknown = JSON.parse(value);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** One line per chosen item of the learner's response; unknown shapes read as "Submitted". */
export function yourResponseLines(value: unknown, labels: Labels): string[] {
  if (typeof value === 'string') {
    // The server stores the submitted response as JSON text; plain text answers stay as is.
    const parsed = parseJsonRecord(value);
    return parsed ? yourResponseLines(parsed, labels) : [value];
  }
  if (!isRecord(value)) return ['No answer recorded'];
  if (value.type === 'terminal_check') return ['Checked in the lab environment'];
  if (typeof value.text === 'string') return [value.text];
  if (typeof value.answerId === 'number') return [labels.answer(value.answerId)];
  const ids = numbersOf(value.answerIds);
  if (ids.length > 0) {
    return value.type === 'ordering'
      ? ids.map((id, index) => `${index + 1}. ${labels.answer(id)}`)
      : ids.map(labels.answer);
  }
  if (Array.isArray(value.placements)) {
    return value.placements.filter(isRecord).map((placement) => {
      const answerId = typeof placement.answerId === 'number' ? placement.answerId : 0;
      const bucket = typeof placement.bucket === 'number' ? placement.bucket : 0;
      return `${labels.answer(answerId)} in ${labels.bucket(bucket)}`;
    });
  }
  return ['Submitted'];
}

export function correctLines(correct: QuizCorrectAnswerDto, labels: Labels): string[] {
  if (!correct) return ['Not shown'];
  if (typeof correct.text === 'string') return [correct.text];
  const ordered = numbersOf(correct.orderedAnswerIds);
  if (ordered.length > 0) return ordered.map((id, index) => `${index + 1}. ${labels.answer(id)}`);
  const ids = numbersOf(correct.answerIds);
  if (ids.length > 0) return ids.map(labels.answer);
  if (correct.placements && correct.placements.length > 0) {
    return correct.placements.map(
      (placement) => `${labels.answer(placement.answerId)} in ${labels.bucket(placement.bucket)}`,
    );
  }
  return ['Not shown'];
}

/** Placements of a stored response (the review carries it as an object or as JSON text). */
export function placementsFromResponse(value: unknown): Record<number, number> | null {
  let record: unknown = value;
  if (typeof record === 'string') {
    try {
      record = JSON.parse(record);
    } catch {
      return null;
    }
  }
  if (typeof record !== 'object' || record === null || !('placements' in record)) return null;
  const list = (record as { placements: unknown }).placements;
  if (!Array.isArray(list)) return null;
  const placements: Record<number, number> = {};
  for (const entry of list) {
    if (typeof entry === 'object' && entry !== null) {
      const { answerId, bucket } = entry as { answerId?: unknown; bucket?: unknown };
      if (typeof answerId === 'number' && typeof bucket === 'number') placements[answerId] = bucket;
    }
  }
  return placements;
}
