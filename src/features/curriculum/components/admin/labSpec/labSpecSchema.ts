import { z } from 'zod';
import type {
  LabMode,
  LabSpecIssue,
  LabSurface,
  LabSpecV3,
  LabStepCheck,
  LabStepV2,
  LabTaskV3,
} from '@/features/labs/types/labSpec';
import { LAB_STEP_DEFAULTS } from '../question/defaults';

// Client mirror of the lab spec v3 rules (contract §3, backend `labSpecV3Schema`) and the
// editor's draft model. The server stays authoritative: `POST /admin/labs/spec/validate`
// and `PUT /admin/labs/:labId/spec` run the same rules again. Issues are keyed by dotted
// path, for example `tasks.0.steps.2.check.command`.

export const STEP_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;
export const STEP_ID_MAX_LENGTH = 64;
export const MAX_STEPS = 100;
export const MAX_TASKS = 20;
export const MAX_STEPS_PER_TASK = 20;
export const MAX_HINTS = 5;
export const MAX_STEP_SETUP = 10;
export const MAX_SCENARIO_SETUP = 20;
export const MAX_ACCEPTED_ANSWERS = 20;
export const MAX_TITLE_LENGTH = 120;
export const MAX_INSTRUCTIONS_LENGTH = 20000;
export const MAX_HINT_LENGTH = 2000;
export const MAX_SHELL_COMMAND_LENGTH = 8000;
export const MAX_SETUP_COMMAND_LENGTH = 4000;
export const MAX_ANSWER_LENGTH = 500;
export const MAX_STEP_POINTS = 1000;
export const MAX_COMPLETION_BONUS = 10000;
export const MIN_TIMEOUT_MS = 1000;
export const MAX_TIMEOUT_MS = 60000;

const NOT_A_NUMBER = 'Enter a number.';
const NOT_A_WHOLE_NUMBER = 'Enter a whole number.';
const NUL_MESSAGE = 'NUL bytes are not allowed.';

function noNul(value: string): boolean {
  return !value.includes('\u0000');
}

function isValidRegex(value: string): boolean {
  try {
    new RegExp(value, 'm');
    return true;
  } catch {
    return false;
  }
}

function wholeNumber(min: number, max: number) {
  const range = `Use a whole number from ${min} to ${max}.`;
  return z
    .number({ error: NOT_A_WHOLE_NUMBER })
    .int(NOT_A_WHOLE_NUMBER)
    .min(min, range)
    .max(max, range);
}

function commandText(max: number) {
  return z
    .string()
    .min(1, 'Enter a command.')
    .max(max, `Use ${max} characters or fewer.`)
    .refine(noNul, NUL_MESSAGE);
}

const numericOp = z
  .enum(['eq', 'ne', 'gt', 'gte', 'lt', 'lte'], { error: 'Choose a comparison.' })
  .default('eq');

const absolutePathSchema = z
  .string()
  .regex(/^\/[^\n'"`$]{1,1023}$/, 'Use an absolute path without quotes or "$".')
  .refine(noNul, NUL_MESSAGE);

const httpPathSchema = z
  .string()
  .regex(/^\/[A-Za-z0-9._~/?=&%:+-]{0,511}$/, 'Use a URL path such as /health.');

const timeoutMsSchema = wholeNumber(MIN_TIMEOUT_MS, MAX_TIMEOUT_MS).default(
  LAB_STEP_DEFAULTS.timeoutMs,
);

const exitExpectSchema = z
  .object({
    mode: z.literal('exitCode'),
    value: wholeNumber(0, 255),
  })
  .strict();

const fileExitExpectSchema = z
  .object({
    mode: z.literal('exitCode'),
    value: z.union([z.literal(0), z.literal(1)], {
      error: 'Use 0 (file exists) or 1 (file missing).',
    }),
  })
  .strict();

const contentExpectSchema = z.discriminatedUnion('mode', [
  z
    .object({
      mode: z.literal('exact'),
      value: z.string().max(4000, 'Use 4000 characters or fewer.'),
    })
    .strict(),
  z
    .object({
      mode: z.literal('contains'),
      value: z.string().min(1, 'Enter text to find.').max(4000, 'Use 4000 characters or fewer.'),
    })
    .strict(),
  z
    .object({
      mode: z.literal('regex'),
      value: z
        .string()
        .min(1, 'Enter a pattern.')
        .max(500, 'Use 500 characters or fewer.')
        .refine(isValidRegex, 'Invalid regular expression.'),
    })
    .strict(),
  z
    .object({
      mode: z.literal('numeric'),
      value: z.number({ error: NOT_A_NUMBER }),
      op: numericOp,
    })
    .strict(),
]);

const statusExpectSchema = z
  .object({
    mode: z.literal('numeric'),
    value: wholeNumber(100, 599),
    op: numericOp,
  })
  .strict();

export const labStepCheckSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('command'),
      command: commandText(MAX_SHELL_COMMAND_LENGTH),
      expect: exitExpectSchema,
      timeoutMs: timeoutMsSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal('output'),
      command: commandText(MAX_SHELL_COMMAND_LENGTH),
      expect: contentExpectSchema,
      timeoutMs: timeoutMsSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal('file'),
      path: absolutePathSchema,
      expect: z.union([fileExitExpectSchema, contentExpectSchema]),
      timeoutMs: timeoutMsSchema,
    })
    .strict(),
  z
    .object({
      type: z.literal('http'),
      path: httpPathSchema,
      port: wholeNumber(1, 65535).default(80),
      expect: statusExpectSchema,
      timeoutMs: timeoutMsSchema,
    })
    .strict(),
]);

const stepIdSchema = z
  .string()
  .regex(STEP_ID_PATTERN, 'Use lowercase letters, numbers, "_" or "-", up to 64 characters.');

export const labHintSchema = z
  .object({
    id: stepIdSchema,
    text: z.string().trim().min(1, 'Enter hint text.').max(2000, 'Use 2000 characters or fewer.'),
  })
  .strict();

export const labStepAnswerSchema = z
  .object({
    accepted: z
      .array(
        z
          .string()
          .trim()
          .min(1, 'Enter an answer.')
          .max(MAX_ANSWER_LENGTH, `Use ${MAX_ANSWER_LENGTH} characters or fewer.`),
      )
      .min(1, 'Add at least one accepted answer.')
      .max(MAX_ACCEPTED_ANSWERS, `Use ${MAX_ACCEPTED_ANSWERS} accepted answers or fewer.`),
    normalize: z
      .enum(['none', 'trim', 'trim_lower', 'collapse_ws_lower'], {
        error: 'Choose how answers are matched.',
      })
      .default('trim_lower'),
  })
  .strict();

const titleSchema = z
  .string()
  .trim()
  .min(1, 'Enter a title.')
  .max(MAX_TITLE_LENGTH, `Use ${MAX_TITLE_LENGTH} characters or fewer.`)
  .refine((value) => !/[\r\n]/.test(value), 'Titles must be one line.');

const instructionsSchema = z
  .string()
  .trim()
  .min(1, 'Enter instructions.')
  .max(MAX_INSTRUCTIONS_LENGTH, `Use ${MAX_INSTRUCTIONS_LENGTH} characters or fewer.`);

const stepSetupSchema = z
  .array(commandText(MAX_SETUP_COMMAND_LENGTH))
  .max(MAX_STEP_SETUP, `Use ${MAX_STEP_SETUP} setup commands or fewer.`)
  .default([]);

export const labStepSchema = z
  .object({
    id: stepIdSchema,
    title: titleSchema,
    instructions: instructionsSchema,
    kind: z.enum(['task', 'question'], { error: 'Choose Task or Question.' }),
    setup: stepSetupSchema,
    check: labStepCheckSchema.optional(),
    answer: labStepAnswerSchema.optional(),
    hints: z.array(labHintSchema).max(MAX_HINTS, `Use ${MAX_HINTS} hints or fewer.`).default([]),
    points: wholeNumber(0, MAX_STEP_POINTS),
    hintCost: wholeNumber(0, MAX_STEP_POINTS).default(LAB_STEP_DEFAULTS.hintCost),
    surface: z
      .enum(['terminal', 'gui', 'both'], { error: 'Choose Terminal, Web UI or Both.' })
      .optional(),
    servicePort: wholeNumber(1, 65535).optional(),
    wrongPenalty: wholeNumber(0, MAX_STEP_POINTS).default(LAB_STEP_DEFAULTS.wrongPenalty),
    guessPenalty: wholeNumber(0, MAX_STEP_POINTS).default(LAB_STEP_DEFAULTS.guessPenalty),
  })
  .strict()
  .superRefine((step, ctx) => {
    if (step.kind === 'task' && !step.check) {
      ctx.addIssue({ code: 'custom', path: ['check'], message: 'Task steps need a check.' });
    }
    if (step.kind === 'task' && step.answer) {
      ctx.addIssue({
        code: 'custom',
        path: ['answer'],
        message: 'Task steps cannot have answers.',
      });
    }
    if (step.kind === 'question' && !step.answer) {
      ctx.addIssue({
        code: 'custom',
        path: ['answer'],
        message: 'Question steps need accepted answers.',
      });
    }
    if (step.kind === 'question' && step.check) {
      ctx.addIssue({
        code: 'custom',
        path: ['check'],
        message: 'Question steps cannot have a check.',
      });
    }
    const hintIds = step.hints.map((hint) => hint.id);
    if (new Set(hintIds).size !== hintIds.length) {
      ctx.addIssue({ code: 'custom', path: ['hints'], message: 'Hint ids must be unique.' });
    }
  });

export const labTaskSchema = z
  .object({
    id: stepIdSchema,
    title: titleSchema,
    instructions: z
      .string()
      .trim()
      .max(MAX_INSTRUCTIONS_LENGTH, `Use ${MAX_INSTRUCTIONS_LENGTH} characters or fewer.`)
      .default(''),
    steps: z
      .array(labStepSchema)
      .min(1, 'Add at least one step.')
      .max(MAX_STEPS_PER_TASK, `Use ${MAX_STEPS_PER_TASK} steps or fewer per task.`),
  })
  .strict();

export const labSurfaceSchema = z
  .object({
    primary: z
      .enum(['terminal', 'service'], { error: 'Choose the view that opens first.' })
      .default('terminal'),
    servicePort: wholeNumber(1, 65535).optional(),
  })
  .strict()
  .superRefine((surface, ctx) => {
    if (surface.primary === 'service' && surface.servicePort === undefined) {
      ctx.addIssue({
        code: 'custom',
        path: ['servicePort'],
        message: 'Choose the web service port that opens first.',
      });
    }
  });

export const labSpecSchema = z
  .object({
    version: z.literal(3, { error: 'The spec version must be 3.' }),
    mode: z.enum(['guided', 'break_fix'], { error: 'Choose Guided or Break-fix.' }),
    scenario: z
      .object({
        intro: z
          .string()
          .trim()
          .max(MAX_INSTRUCTIONS_LENGTH, `Use ${MAX_INSTRUCTIONS_LENGTH} characters or fewer.`)
          .default(''),
        setup: z
          .array(commandText(MAX_SETUP_COMMAND_LENGTH))
          .max(MAX_SCENARIO_SETUP, `Use ${MAX_SCENARIO_SETUP} setup commands or fewer.`)
          .default([]),
        verifyBrokenFirst: z.boolean().default(false),
      })
      .strict(),
    completionBonus: wholeNumber(0, MAX_COMPLETION_BONUS).default(
      LAB_STEP_DEFAULTS.completionBonus,
    ),
    surface: labSurfaceSchema.optional(),
    tasks: z
      .array(labTaskSchema)
      .min(1, 'Add at least one task.')
      .max(MAX_TASKS, `Use ${MAX_TASKS} tasks or fewer.`),
  })
  .strict()
  .superRefine((spec, ctx) => {
    const taskIds = spec.tasks.map((task) => task.id);
    if (new Set(taskIds).size !== taskIds.length) {
      ctx.addIssue({ code: 'custom', path: ['tasks'], message: 'Task ids must be unique.' });
    }
    const stepIds = spec.tasks.flatMap((task) => task.steps.map((step) => step.id));
    if (new Set(stepIds).size !== stepIds.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['tasks'],
        message: 'Step ids must be unique across the lab.',
      });
    }
    if (stepIds.length > MAX_STEPS) {
      ctx.addIssue({
        code: 'custom',
        path: ['tasks'],
        message: `A lab can have at most ${MAX_STEPS} steps in total.`,
      });
    }
    spec.tasks.forEach((task, taskIndex) =>
      task.steps.forEach((step, stepIndex) => {
        const needsPort = step.surface === 'gui' || step.surface === 'both';
        if (
          needsPort &&
          step.servicePort === undefined &&
          spec.surface?.servicePort === undefined
        ) {
          ctx.addIssue({
            code: 'custom',
            path: ['tasks', taskIndex, 'steps', stepIndex, 'servicePort'],
            message:
              'Web UI steps need a service port: set one on the step or on the lab environment view.',
          });
        }
      }),
    );
    if (spec.scenario.verifyBrokenFirst && spec.mode !== 'break_fix') {
      ctx.addIssue({
        code: 'custom',
        path: ['scenario', 'verifyBrokenFirst'],
        message: 'Verify-broken-first only applies to break-fix labs.',
      });
    }
  });

/** Client-side issues for any value, keyed by path. Empty when the spec is valid. */
export function clientSpecIssues(spec: unknown): LabSpecIssue[] {
  const result = labSpecSchema.safeParse(spec);
  if (result.success) return [];
  return result.error.issues.map((issue) => ({
    path: issue.path.map(String).join('.'),
    message: issue.message,
  }));
}

/** Keys the strict schema does not know (used to refuse a JSON apply that would drop them). */
export function unrecognizedKeyIssues(spec: unknown): LabSpecIssue[] {
  const result = labSpecSchema.safeParse(spec);
  if (result.success) return [];
  return result.error.issues
    .filter((issue) => issue.code === 'unrecognized_keys')
    .map((issue) => ({ path: issue.path.map(String).join('.'), message: issue.message }));
}

/* ── Draft model ─────────────────────────────────────────────────────── */

/** One step in the editor. `key` is a stable local id (ReorderList identity, selection). */
export interface StepDraft {
  key: string;
  /** The id follows the position (`t1-s2`) until the author edits it. */
  autoId: boolean;
  step: LabStepV2;
}

export interface TaskDraft {
  key: string;
  /** The id follows the position (`t1`) until the author edits it. */
  autoId: boolean;
  id: string;
  title: string;
  instructions: string;
  steps: StepDraft[];
}

export interface SpecDraft {
  mode: LabMode;
  scenario: LabSpecV3['scenario'];
  completionBonus: number;
  /** Environment view; null = terminal first (the field is left out of the saved spec). */
  surface: LabSurface | null;
  tasks: TaskDraft[];
}

let draftKeySequence = 0;

export function createStepKey(): string {
  draftKeySequence += 1;
  return `draft-step-${draftKeySequence}`;
}

export function createTaskKey(): string {
  draftKeySequence += 1;
  return `draft-task-${draftKeySequence}`;
}

export function emptyCheck(): LabStepCheck {
  return {
    type: 'command',
    command: '',
    expect: { mode: 'exitCode', value: 0 },
    timeoutMs: LAB_STEP_DEFAULTS.timeoutMs,
  };
}

/** A new task step with the authoring defaults (points 25, hint cost 5). */
export function emptyStep(id = ''): LabStepV2 {
  return {
    id,
    title: '',
    instructions: '',
    kind: 'task',
    setup: [],
    check: emptyCheck(),
    hints: [],
    points: LAB_STEP_DEFAULTS.points,
    hintCost: LAB_STEP_DEFAULTS.hintCost,
    wrongPenalty: 0,
    guessPenalty: 0,
  };
}

export function emptyStepDraft(): StepDraft {
  return { key: createStepKey(), autoId: true, step: emptyStep() };
}

export function emptyTaskDraft(): TaskDraft {
  return {
    key: createTaskKey(),
    autoId: true,
    id: '',
    title: '',
    instructions: '',
    steps: [emptyStepDraft()],
  };
}

/** A spec with the authoring defaults and one empty task with one empty step. */
export function emptySpec(): LabSpecV3 {
  return {
    version: 3,
    mode: 'guided',
    scenario: { intro: '', setup: [], verifyBrokenFirst: false },
    completionBonus: LAB_STEP_DEFAULTS.completionBonus,
    tasks: [{ id: 't1', title: '', instructions: '', steps: [emptyStep('t1-s1')] }],
  };
}

// Fills the lists an editor needs when a hand-edited JSON omits or mistypes them.
function normalizeStep(step: LabStepV2): LabStepV2 {
  return {
    ...step,
    setup: Array.isArray(step.setup) ? step.setup : [],
    hints: Array.isArray(step.hints) ? step.hints : [],
    answer:
      step.answer && Array.isArray(step.answer.accepted)
        ? step.answer
        : step.answer
          ? { ...step.answer, accepted: [] }
          : undefined,
  };
}

/** Input of `specToDraft`: a stored spec, or a hand-edited JSON that may omit parts. */
export interface SpecInput {
  mode?: LabMode;
  scenario?: Partial<LabSpecV3['scenario']>;
  completionBonus?: number;
  surface?: LabSurface;
  tasks: Array<Partial<Omit<LabTaskV3, 'steps'>> & { steps?: LabStepV2[] }>;
}

/** Loads a spec into the editor. Existing tasks and steps keep their ids (autoId false). */
export function specToDraft(spec: SpecInput, autoId = false): SpecDraft {
  const mode = spec.mode ?? 'guided';
  const draft: SpecDraft = {
    mode,
    scenario: {
      intro: spec.scenario?.intro ?? '',
      setup: spec.scenario?.setup ?? [],
      verifyBrokenFirst: mode === 'break_fix' && spec.scenario?.verifyBrokenFirst === true,
    },
    completionBonus: spec.completionBonus ?? LAB_STEP_DEFAULTS.completionBonus,
    surface: spec.surface ?? null,
    tasks: spec.tasks.map((task) => ({
      key: createTaskKey(),
      autoId,
      id: task.id ?? '',
      title: task.title ?? '',
      instructions: task.instructions ?? '',
      steps: (task.steps ?? []).map((step) => ({
        key: createStepKey(),
        autoId,
        step: normalizeStep(step),
      })),
    })),
  };
  return autoId ? applyAutoIds(draft) : draft;
}

export function draftToSpec(draft: SpecDraft): LabSpecV3 {
  return {
    version: 3,
    mode: draft.mode,
    scenario: draft.scenario,
    completionBonus: draft.completionBonus,
    ...(draft.surface ? { surface: draft.surface } : {}),
    tasks: draft.tasks.map((task) => ({
      id: task.id,
      title: task.title,
      instructions: task.instructions,
      steps: task.steps.map((entry) => entry.step),
    })),
  };
}

export function specKey(spec: LabSpecV3): string {
  return JSON.stringify(spec);
}

/**
 * Recomputes the ids that still follow their position: tasks `t<n>`, steps `t<n>-s<m>`.
 * Hand-edited ids are kept; an automatic id never collides with one (a numeric suffix is added).
 */
export function applyAutoIds(draft: SpecDraft): SpecDraft {
  const taken = new Set<string>();
  for (const task of draft.tasks) {
    if (!task.autoId) taken.add(task.id);
    for (const entry of task.steps) if (!entry.autoId) taken.add(entry.step.id);
  }
  const claim = (base: string): string => {
    const id = uniqueStepId(base, [...taken]);
    taken.add(id);
    return id;
  };
  return {
    ...draft,
    tasks: draft.tasks.map((task, taskIndex) => ({
      ...task,
      id: task.autoId ? claim(`t${taskIndex + 1}`) : task.id,
      steps: task.steps.map((entry, stepIndex) =>
        entry.autoId
          ? { ...entry, step: { ...entry.step, id: claim(`t${taskIndex + 1}-s${stepIndex + 1}`) } }
          : entry,
      ),
    })),
  };
}

export function countSteps(draft: SpecDraft): number {
  return draft.tasks.reduce((sum, task) => sum + task.steps.length, 0);
}

/** `base` when free, else `base-2`, `base-3`, ... (never a taken id). */
export function uniqueStepId(base: string, taken: ReadonlyArray<string>): string {
  const root = base || 'step';
  if (!taken.includes(root)) return root;
  for (let n = 2; ; n += 1) {
    const suffix = `-${n}`;
    const candidate = `${root.slice(0, STEP_ID_MAX_LENGTH - suffix.length)}${suffix}`;
    if (!taken.includes(candidate)) return candidate;
  }
}

/** Keeps the first message per path. */
export function issuesToRecord(issues: ReadonlyArray<LabSpecIssue>): Record<string, string> {
  const record: Record<string, string> = {};
  for (const issue of issues) {
    if (!(issue.path in record)) record[issue.path] = issue.message;
  }
  return record;
}

/** Issues under `prefix`, with the prefix removed (`steps.2.check.command` -> `check.command`). */
export function relativeIssues(
  issues: Record<string, string>,
  prefix: string,
): Record<string, string> {
  const relative: Record<string, string> = {};
  for (const [path, message] of Object.entries(issues)) {
    if (path.startsWith(prefix)) relative[path.slice(prefix.length)] = message;
  }
  return relative;
}

/** Per-row messages for a list stored under `prefix` (`setup.0`, `setup.1`, ...). */
export function rowIssues(
  issues: Record<string, string>,
  prefix: string,
  count: number,
): Array<string | undefined> {
  return Array.from({ length: count }, (_, index) => issues[`${prefix}.${index}`]);
}
