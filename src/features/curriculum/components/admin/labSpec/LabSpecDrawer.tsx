import { useEffect, useMemo, useState } from 'react';
import {
  Button,
  ConfirmDialog,
  Drawer,
  DrawerFormSkeleton,
  ErrorState,
  FieldError,
  Icon,
  InlineAlert,
  Switch,
  TabSwitcher,
  Textarea,
  toast,
  type SelectOptionItem,
  type TabSwitcherItem,
} from '@/shared/components';
import { usePermission } from '@/shared/hooks';
import {
  getErrorCode,
  getErrorMessage,
  getFieldErrors,
  getStatusCode,
  isApiError,
  isCanceledError,
} from '@/shared/services/apiError';
import { pluralize } from '@/shared/utils';
import {
  useAdminLab,
  useCreateAdminLab,
  useLabImages,
  useSetLabActive,
  useSyncLabImages,
  useUpdateAdminLab,
  useValidateLabSpec,
} from '@/features/labs/hooks/useAdminLabs';
import type { AdminLabDetailDto, UpdateAdminLabPayload } from '@/features/labs/types/admin';
import type { LabSpecIssue, LabSurface } from '@/features/labs/types/labSpec';
import { useCurriculumReferenceData } from '../../../hooks/useAdminCurriculum';
import {
  createPayload,
  emptyFormValues,
  FIELD_LABEL,
  FIELD_TAB,
  formIssues,
  formKey,
  toFormValues,
  updatePayload,
  type LabFormValues,
} from './labForm';
import { LabDetailsTab, LabEnvironmentTab, LabWalkthroughTab } from './LabFormTabs';
import { ScenarioEditor, type ScenarioValue } from './ScenarioEditor';
import { SpecIssues } from './SpecIssues';
import { StepEditor } from './StepEditor';
import { TaskEditor } from './TaskEditor';
import { TaskStepList, type Selection } from './TaskStepList';
import {
  applyAutoIds,
  clientSpecIssues,
  countSteps,
  createStepKey,
  draftToSpec,
  emptySpec,
  emptyStepDraft,
  emptyTaskDraft,
  issuesToRecord,
  MAX_STEPS,
  MAX_STEPS_PER_TASK,
  MAX_TASKS,
  MAX_TITLE_LENGTH,
  relativeIssues,
  specKey,
  specToDraft,
  unrecognizedKeyIssues,
  type SpecDraft,
  type SpecInput,
  type StepDraft,
  type TaskDraft,
} from './labSpecSchema';

// The staff lab editor (create and edit). One drawer, one save:
//   Details, Environment, Scenario, Tasks & steps, Walkthrough, JSON (escape hatch).
// Client rules block Save and are summarised; the server validates the spec live (debounced)
// and its issues are listed too. Saving sends only what changed in one request; a 409
// `LAB_IN_USE` asks for confirmation and resends with `?confirm=1`. The header Active switch
// publishes the saved lab and explains why it cannot be published yet.

const LABS_PERMISSION = 'platform.labs.manage';
const VALIDATE_DEBOUNCE_MS = 600;
const NO_ISSUES: LabSpecIssue[] = [];
const NO_WARNINGS: string[] = [];
const MAX_SUMMARY_ROWS = 8;
const MAX_SPEC_ISSUE_ROWS = 5;

export type LabEditorTab =
  'details' | 'environment' | 'scenario' | 'tasks' | 'walkthrough' | 'json';

const TAB_ITEMS: ReadonlyArray<TabSwitcherItem<LabEditorTab>> = [
  { id: 'details', label: 'Details', icon: 'settings' },
  { id: 'environment', label: 'Environment', icon: 'container' },
  { id: 'scenario', label: 'Scenario', icon: 'bug' },
  { id: 'tasks', label: 'Tasks & steps', icon: 'checklist' },
  { id: 'walkthrough', label: 'Walkthrough', icon: 'walkthrough' },
  { id: 'json', label: 'JSON', icon: 'code' },
];

/** Editor state for one opening of the drawer. Edits live here until saved or closed. */
interface EditorSession {
  /** Null while creating. */
  labId: number | null;
  values: LabFormValues;
  baselineValues: LabFormValues;
  draft: SpecDraft;
  /** Spec key the editor started from; the spec is changed when it differs. */
  baselineSpecKey: string;
  jsonText: string;
  jsonErrors: string[];
}

interface ServerValidation {
  key: string;
  issues: LabSpecIssue[];
  warnings: string[];
  failed: boolean;
}

interface SaveFailure {
  key: string;
  issues: LabSpecIssue[];
  fields: Record<string, string>;
  message: string;
}

interface PendingConfirm {
  liveInstances: number;
  payload: UpdateAdminLabPayload;
  snapshot: { values: LabFormValues; specKey: string };
}

export interface LabSpecDrawerProps {
  open: boolean;
  /** Lab to edit; null opens the editor for a new lab. */
  labId: number | null;
  /** First tab shown. Defaults to Tasks & steps when editing and Details when creating. */
  initialTab?: LabEditorTab;
  onClose: () => void;
  /** After a create: the drawer closes unless this switches it to the new lab. */
  onCreated?: (labId: number) => void;
}

function createSession(lab: AdminLabDetailDto | null): EditorSession {
  const values = lab ? toFormValues(lab) : emptyFormValues();
  const draft = lab?.spec ? specToDraft(lab.spec) : specToDraft(emptySpec(), true);
  return {
    labId: lab?.labId ?? null,
    values,
    baselineValues: values,
    draft,
    baselineSpecKey: specKey(draftToSpec(draft)),
    jsonText: '',
    jsonErrors: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function issuesFromError(error: unknown): LabSpecIssue[] {
  if (!isApiError(error)) return [];
  return error.errors.flatMap((detail) =>
    typeof detail.path === 'string' && typeof detail.message === 'string'
      ? [{ path: detail.path, message: detail.message }]
      : [],
  );
}

function liveInstancesOf(error: unknown): number {
  if (!isApiError(error)) return 0;
  const count = error.errors[0]?.liveInstances;
  return typeof count === 'number' ? count : 0;
}

function activationMessage(error: unknown): string {
  return getErrorCode(error) === 'LAB_NOT_READY'
    ? 'The lab is not ready yet. See the reasons below.'
    : getErrorMessage(error);
}

function mergeIssues(
  first: ReadonlyArray<LabSpecIssue>,
  second: ReadonlyArray<LabSpecIssue>,
): LabSpecIssue[] {
  const seen = new Set<string>();
  return [...first, ...second].filter((issue) => {
    const key = `${issue.path}|${issue.message}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Problems of a hand-edited JSON that would not fit the editor (all of them, not only the first). */
function jsonShapeProblems(parsed: unknown): string[] {
  if (!isRecord(parsed)) return ['The spec must be a JSON object.'];
  if (!Array.isArray(parsed.tasks)) return ['The spec needs a "tasks" list.'];
  const problems: string[] = [];
  parsed.tasks.forEach((task, index) => {
    if (!isRecord(task)) {
      problems.push(`Task ${index + 1} must be a JSON object.`);
      return;
    }
    if (!Array.isArray(task.steps)) {
      problems.push(`Task ${index + 1} needs a "steps" list.`);
    } else if (!task.steps.every(isRecord)) {
      problems.push(`Every step of task ${index + 1} must be a JSON object.`);
    }
  });
  for (const issue of unrecognizedKeyIssues(parsed)) {
    problems.push(`${issue.path ? `${issue.path}: ` : ''}${issue.message}.`);
  }
  return problems;
}

/** Why the saved lab cannot be activated (empty when it can). */
function readinessReasons(
  lab: AdminLabDetailDto,
  imageActive: boolean | undefined,
  imageName: string | null,
): string[] {
  const reasons: string[] = [];
  if (lab.specStatus === 'missing') reasons.push('The lab has no tasks and steps yet.');
  if (lab.specStatus === 'invalid') {
    reasons.push('The saved spec is invalid. Fix the issues listed under Tasks & steps.');
  }
  if (lab.imageId === null) reasons.push('No image is selected (Environment tab).');
  else if (imageActive === false) {
    reasons.push(`The image ${imageName ?? ''} is inactive. Choose another or sync the images.`);
  }
  if (!lab.ready && reasons.length === 0) reasons.push('The lab is not ready.');
  return reasons;
}

export function LabSpecDrawer({ open, labId, initialTab, onClose, onCreated }: LabSpecDrawerProps) {
  const canManage = usePermission(LABS_PERMISSION);
  const creating = labId === null;
  const labQuery = useAdminLab(labId ?? 0, open && canManage && !creating);
  const lab = labQuery.data && labQuery.data.labId === labId ? labQuery.data : undefined;
  const references = useCurriculumReferenceData();
  const imagesQuery = useLabImages(open && canManage);
  const syncImages = useSyncLabImages();

  const initial = useMemo(
    () => (creating ? createSession(null) : lab ? createSession(lab) : null),
    [creating, lab],
  );
  const [edit, setEdit] = useState<EditorSession | null>(null);
  const session = edit && edit.labId === labId ? edit : initial;
  const draft = session?.draft ?? null;

  const [tab, setTab] = useState<LabEditorTab>(initialTab ?? (creating ? 'details' : 'tasks'));
  const [selection, setSelection] = useState<Selection | null>(null);

  /* ── Derived spec state ──────────────────────────────────────────────── */

  const spec = useMemo(() => (draft ? draftToSpec(draft) : null), [draft]);
  const specText = spec ? specKey(spec) : '';
  const specJson = spec ? JSON.stringify(spec, null, 2) : '';
  const specChanged = session !== null && specText !== session.baselineSpecKey;
  const clientIssues = useMemo(() => (spec ? clientSpecIssues(spec) : []), [spec]);
  const clientValid = clientIssues.length === 0;

  const validate = useValidateLabSpec();
  const validateSpec = validate.mutateAsync;
  const [validation, setValidation] = useState<ServerValidation | null>(null);

  // Live validation: 600 ms after the last change, and an older request is aborted.
  useEffect(() => {
    if (!open || !spec) return;
    const key = specText;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      validateSpec({ spec, signal: controller.signal }).then(
        (result) => {
          if (controller.signal.aborted) return;
          setValidation({ key, issues: result.issues, warnings: result.warnings, failed: false });
        },
        (error: unknown) => {
          if (controller.signal.aborted || isCanceledError(error)) return;
          setValidation({ key, issues: [], warnings: [], failed: true });
        },
      );
    }, VALIDATE_DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [open, spec, specText, validateSpec]);

  const valuesText = session ? formKey(session.values) : '';
  const saveKey = `${valuesText}|${specText}`;
  const [saveFailure, setSaveFailure] = useState<SaveFailure | null>(null);
  const currentFailure = saveFailure !== null && saveFailure.key === saveKey ? saveFailure : null;
  const freshValidation = validation !== null && validation.key === specText ? validation : null;
  const serverIssues = useMemo<LabSpecIssue[]>(
    () => mergeIssues(freshValidation?.issues ?? NO_ISSUES, currentFailure?.issues ?? NO_ISSUES),
    [freshValidation, currentFailure],
  );
  const warnings = freshValidation?.warnings ?? NO_WARNINGS;
  // A new lab with an untouched spec shows no issues yet; client messages win over the
  // server's for the same field (both say the same thing, in different words).
  const shownIssues = useMemo(() => {
    if (creating && !specChanged) return NO_ISSUES;
    const clientPaths = new Set(clientIssues.map((issue) => issue.path));
    return mergeIssues(
      clientIssues,
      serverIssues.filter((issue) => !clientPaths.has(issue.path)),
    );
  }, [creating, specChanged, clientIssues, serverIssues]);
  const fieldIssues = useMemo(() => issuesToRecord(shownIssues), [shownIssues]);

  /* ── Derived form state ──────────────────────────────────────────────── */

  const formProblems = useMemo(() => (session ? formIssues(session.values) : {}), [session]);
  const formProblemsShown: Partial<Record<keyof LabFormValues, string>> = {
    ...formProblems,
    ...(currentFailure
      ? Object.fromEntries(
          Object.entries(currentFailure.fields).filter(([name]) => name in FIELD_TAB),
        )
      : {}),
  };
  const valuesChanged = session !== null && valuesText !== formKey(session.baselineValues);
  const jsonUnapplied = session !== null && tab === 'json' && session.jsonText !== specJson;
  const dirty = valuesChanged || specChanged || jsonUnapplied;

  /** Everything that blocks Save, with the tab that fixes it. */
  const problems = useMemo(() => {
    const rows: Array<{ tab: LabEditorTab; label: string; message: string }> = [];
    for (const [name, message] of Object.entries(formProblems) as Array<
      [keyof LabFormValues, string]
    >) {
      rows.push({ tab: FIELD_TAB[name], label: FIELD_LABEL[name], message });
    }
    if (jsonUnapplied) {
      rows.push({ tab: 'json', label: 'JSON', message: 'Apply or discard the JSON edits.' });
    }
    if (specChanged && !clientValid) {
      rows.push({
        tab: 'tasks',
        label: 'Spec',
        message: `${pluralize(clientIssues.length, 'problem', 'problems')} in the scenario, tasks or steps.`,
      });
    }
    return rows;
  }, [formProblems, jsonUnapplied, specChanged, clientValid, clientIssues.length]);

  /* ── Mutations ───────────────────────────────────────────────────────── */

  const create = useCreateAdminLab();
  const update = useUpdateAdminLab(labId ?? 0);
  const saving = create.isPending || update.isPending;
  const canSave = canManage && session !== null && dirty && problems.length === 0 && !saving;
  const [confirmInUse, setConfirmInUse] = useState<PendingConfirm | null>(null);
  const [savedWarnings, setSavedWarnings] = useState<string[]>([]);
  const [savedOnce, setSavedOnce] = useState(false);

  const setActive = useSetLabActive();
  const [activeError, setActiveError] = useState<string | null>(null);
  const activeChecked =
    setActive.isPending && setActive.variables
      ? setActive.variables.isActive
      : (lab?.isActive ?? false);

  function handleClose() {
    setEdit(null);
    setSaveFailure(null);
    setActiveError(null);
    setConfirmInUse(null);
    setSavedWarnings([]);
    onClose();
  }

  function patch(next: Partial<EditorSession>) {
    if (!session) return;
    setEdit({ ...session, ...next });
  }

  function updateDraft(next: SpecDraft) {
    patch({ draft: applyAutoIds(next) });
  }

  function markSaved(snapshot: PendingConfirm['snapshot']) {
    // Keep the edits when the author kept typing during the request.
    setEdit((current) =>
      current && current.labId === labId
        ? { ...current, baselineValues: snapshot.values, baselineSpecKey: snapshot.specKey }
        : current,
    );
  }

  async function runUpdate(
    id: number,
    payload: UpdateAdminLabPayload,
    snapshot: PendingConfirm['snapshot'],
    confirm: boolean,
    key: string,
  ) {
    try {
      const result = await update.mutateAsync({ payload, confirm });
      setSavedWarnings(result.warnings);
      setSavedOnce(true);
      markSaved(snapshot);
      toast.success('Lab saved.');
    } catch (error) {
      if (getErrorCode(error) === 'LAB_IN_USE' && !confirm) {
        setConfirmInUse({ liveInstances: liveInstancesOf(error), payload, snapshot });
        return;
      }
      setSaveFailure({
        key,
        issues: issuesFromError(error),
        fields: getFieldErrors(error),
        message: getErrorMessage(error),
      });
    }
    void id;
  }

  async function handleSave() {
    if (!session || !spec || !canSave) return;
    const snapshot = { values: session.values, specKey: specText };
    const key = saveKey;
    setSaveFailure(null);
    setSavedWarnings([]);
    if (labId === null) {
      try {
        const created = await create.mutateAsync(
          createPayload(session.values, specChanged ? spec : null),
        );
        toast.success('Lab created.');
        setEdit(null);
        if (onCreated) onCreated(created.labId);
        else handleClose();
      } catch (error) {
        setSaveFailure({
          key,
          issues: issuesFromError(error),
          fields: getFieldErrors(error),
          message: getErrorMessage(error),
        });
      }
      return;
    }
    const payload = updatePayload(
      session.values,
      session.baselineValues,
      specChanged ? spec : null,
    );
    await runUpdate(labId, payload, snapshot, false, key);
  }

  function handleActiveChange(isActive: boolean) {
    if (labId === null) return;
    setActiveError(null);
    setActive.mutate(
      { labId, isActive },
      { onError: (error) => setActiveError(activationMessage(error)) },
    );
  }

  function handleSync() {
    syncImages.mutate(undefined, {
      onSuccess: (result) =>
        toast.success(
          `Images synced: ${result.created} new, ${result.updated} updated, ${result.deactivated} deactivated.`,
        ),
      onError: (error) => toast.error(error),
    });
  }

  /* ── Scenario ────────────────────────────────────────────────────────── */

  const scenarioValue: ScenarioValue | null = draft
    ? {
        mode: draft.mode,
        intro: draft.scenario.intro,
        setup: draft.scenario.setup,
        completionBonus: draft.completionBonus,
        verifyBrokenFirst: draft.scenario.verifyBrokenFirst,
      }
    : null;

  function changeScenario(next: ScenarioValue) {
    if (!draft) return;
    updateDraft({
      ...draft,
      mode: next.mode,
      scenario: {
        intro: next.intro,
        setup: next.setup,
        verifyBrokenFirst: next.mode === 'break_fix' && next.verifyBrokenFirst,
      },
      completionBonus: next.completionBonus,
    });
  }

  function changeSurface(surface: LabSurface | null) {
    if (!draft) return;
    updateDraft({ ...draft, surface });
  }

  /* ── Tasks and steps ─────────────────────────────────────────────────── */

  const tasks = useMemo(() => draft?.tasks ?? [], [draft]);
  const firstTask = tasks[0];
  const resolved =
    resolveSelection(tasks, selection) ??
    (firstTask
      ? firstTask.steps[0]
        ? ({ kind: 'step', key: firstTask.steps[0].key } as const)
        : ({ kind: 'task', key: firstTask.key } as const)
      : null);

  function locateStep(key: string): { taskIndex: number; stepIndex: number } | null {
    for (let taskIndex = 0; taskIndex < tasks.length; taskIndex += 1) {
      const stepIndex = tasks[taskIndex].steps.findIndex((entry) => entry.key === key);
      if (stepIndex >= 0) return { taskIndex, stepIndex };
    }
    return null;
  }

  const flaggedKeys = useMemo(() => {
    const keys = new Set<string>();
    const paths = Object.keys(fieldIssues);
    tasks.forEach((task, taskIndex) => {
      const taskPrefix = `tasks.${taskIndex}`;
      const stepsPrefix = `${taskPrefix}.steps.`;
      if (
        paths.some(
          (path) =>
            path === taskPrefix ||
            (path.startsWith(`${taskPrefix}.`) && !path.startsWith(stepsPrefix)),
        )
      ) {
        keys.add(task.key);
      }
      task.steps.forEach((entry, stepIndex) => {
        const prefix = `${stepsPrefix}${stepIndex}`;
        if (paths.some((path) => path === prefix || path.startsWith(`${prefix}.`))) {
          keys.add(entry.key);
        }
      });
    });
    return keys;
  }, [fieldIssues, tasks]);

  function reorderTasks(keys: Array<number | string>) {
    if (!draft) return;
    const byKey = new Map(tasks.map((task) => [task.key, task]));
    const next = keys.flatMap((key) => {
      const task = byKey.get(String(key));
      return task ? [task] : [];
    });
    updateDraft({ ...draft, tasks: next });
  }

  function replaceTask(taskKey: string, change: (task: TaskDraft) => TaskDraft) {
    if (!draft) return;
    updateDraft({
      ...draft,
      tasks: tasks.map((task) => (task.key === taskKey ? change(task) : task)),
    });
  }

  function reorderSteps(taskKey: string, keys: Array<number | string>) {
    replaceTask(taskKey, (task) => {
      const byKey = new Map(task.steps.map((entry) => [entry.key, entry]));
      return {
        ...task,
        steps: keys.flatMap((key) => {
          const entry = byKey.get(String(key));
          return entry ? [entry] : [];
        }),
      };
    });
  }

  function addTask() {
    if (!draft || tasks.length >= MAX_TASKS || countSteps(draft) >= MAX_STEPS) return;
    const entry = emptyTaskDraft();
    updateDraft({ ...draft, tasks: [...tasks, entry] });
    setSelection({ kind: 'task', key: entry.key });
    setTab('tasks');
  }

  function deleteTask(taskKey: string) {
    if (!draft || tasks.length <= 1) return;
    const position = tasks.findIndex((task) => task.key === taskKey);
    const next = tasks.filter((task) => task.key !== taskKey);
    const neighbour = next[Math.max(0, Math.min(position, next.length - 1))];
    updateDraft({ ...draft, tasks: next });
    if (neighbour) setSelection({ kind: 'task', key: neighbour.key });
  }

  function addStep(taskKey: string) {
    if (!draft || countSteps(draft) >= MAX_STEPS) return;
    const entry = emptyStepDraft();
    replaceTask(taskKey, (task) =>
      task.steps.length >= MAX_STEPS_PER_TASK ? task : { ...task, steps: [...task.steps, entry] },
    );
    setSelection({ kind: 'step', key: entry.key });
  }

  function duplicateStep(taskKey: string, stepKey: string) {
    if (!draft || countSteps(draft) >= MAX_STEPS) return;
    let copyKey = '';
    replaceTask(taskKey, (task) => {
      const position = task.steps.findIndex((entry) => entry.key === stepKey);
      const source = task.steps[position];
      if (!source || task.steps.length >= MAX_STEPS_PER_TASK) return task;
      const step = structuredClone(source.step);
      step.title = source.step.title
        ? `${source.step.title} (copy)`.slice(0, MAX_TITLE_LENGTH)
        : '';
      const copy: StepDraft = { key: createStepKey(), autoId: true, step };
      copyKey = copy.key;
      return {
        ...task,
        steps: [...task.steps.slice(0, position + 1), copy, ...task.steps.slice(position + 1)],
      };
    });
    if (copyKey) setSelection({ kind: 'step', key: copyKey });
  }

  function deleteStep(taskKey: string, stepKey: string) {
    let neighbourKey = '';
    replaceTask(taskKey, (task) => {
      if (task.steps.length <= 1) return task;
      const position = task.steps.findIndex((entry) => entry.key === stepKey);
      const next = task.steps.filter((entry) => entry.key !== stepKey);
      neighbourKey = next[Math.max(0, Math.min(position, next.length - 1))]?.key ?? '';
      return { ...task, steps: next };
    });
    if (neighbourKey) setSelection({ kind: 'step', key: neighbourKey });
  }

  function updateStep(taskKey: string, next: StepDraft) {
    replaceTask(taskKey, (task) => ({
      ...task,
      steps: task.steps.map((entry) => (entry.key === next.key ? next : entry)),
    }));
  }

  /* ── JSON view ───────────────────────────────────────────────────────── */

  function changeTab(next: LabEditorTab) {
    if (!session || next === tab) return;
    if (tab === 'json' && jsonUnapplied) {
      if (!applyJson()) return;
    }
    if (next === 'json') patch({ jsonText: specJson, jsonErrors: [] });
    setTab(next);
  }

  /** Applies the JSON text to the draft; false (and the problems shown) when it does not fit. */
  function applyJson(): boolean {
    if (!session) return false;
    let parsed: unknown;
    try {
      parsed = JSON.parse(session.jsonText);
    } catch {
      patch({ jsonErrors: ['The JSON is not valid. Fix it or discard the edits.'] });
      return false;
    }
    const shape = jsonShapeProblems(parsed);
    if (shape.length > 0) {
      patch({ jsonErrors: shape });
      return false;
    }
    const nextDraft = specToDraft(parsed as SpecInput);
    patch({
      draft: nextDraft,
      jsonErrors: [],
      jsonText: JSON.stringify(draftToSpec(nextDraft), null, 2),
    });
    setSelection(null);
    return true;
  }

  /* ── Render ──────────────────────────────────────────────────────────── */

  const footer = (requestClose: () => void) => (
    <>
      {problems.length > 0 && dirty ? (
        <p role="status" className="mr-auto flex min-w-0 items-center gap-2 text-sm text-signal">
          <Icon name="error" size={16} className="shrink-0" />
          <span className="min-w-0">
            Cannot save yet: {pluralize(problems.length, 'problem', 'problems')}.
          </span>
          <Button variant="ghost" size="sm" onClick={() => changeTab(problems[0].tab)}>
            Review
          </Button>
        </p>
      ) : null}
      <Button variant="ghost" disabled={saving} onClick={requestClose}>
        {savedOnce && !dirty ? 'Close' : 'Cancel'}
      </Button>
      {session && canManage ? (
        <Button
          variant="primary"
          status={saving ? 'loading' : 'idle'}
          statusLabels={{ loading: 'Saving…' }}
          disabled={!canSave}
          onClick={() => void handleSave()}
        >
          {creating ? 'Create lab' : 'Save'}
        </Button>
      ) : null}
    </>
  );

  const difficultyOptions: SelectOptionItem[] = (references.difficulties.data ?? []).map(
    (option) => ({ value: String(option.difficultyId), label: option.name }),
  );
  const categoryOptions: SelectOptionItem[] = (references.categories.data ?? []).map((option) => ({
    value: String(option.categoryId),
    label: option.name,
  }));

  function renderHeader(current: AdminLabDetailDto | undefined) {
    if (!current) {
      return (
        <p className="text-sm text-muted">
          Fill in the details and choose an image. Save the lab to test its steps and to activate
          it.
        </p>
      );
    }
    const image = (imagesQuery.data ?? []).find((item) => item.imageId === current.imageId);
    const reasons = current.ready
      ? []
      : readinessReasons(current, image?.isActive, current.imageName);
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="font-mono text-sm text-muted">{current.slug}</span>
            <span
              className="has-tooltip inline-flex shrink-0"
              data-tooltip={current.ready ? 'Ready' : 'Not ready'}
            >
              <Icon
                name={current.ready ? 'verified' : 'warning'}
                size={18}
                title={current.ready ? 'Ready' : 'Not ready'}
                className={current.ready ? 'text-success' : 'text-warning'}
              />
            </span>
          </div>
          <Switch
            label="Active"
            checked={activeChecked}
            disabled={!current.ready && !current.isActive}
            isLoading={setActive.isPending}
            error={activeError ?? undefined}
            onCheckedChange={handleActiveChange}
          />
        </div>
        {reasons.length > 0 ? (
          <InlineAlert tone="warning" title="Not ready to activate">
            <ul className="list-disc pl-5">
              {reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
            {dirty ? <p className="mt-1">This reflects the saved lab, not unsaved edits.</p> : null}
          </InlineAlert>
        ) : null}
      </div>
    );
  }

  function renderBody() {
    if (!canManage) {
      return <ErrorState title="You do not have access to labs." />;
    }
    if (!session || !draft || !scenarioValue || !spec) {
      if (labQuery.isError) {
        if (getStatusCode(labQuery.error) === 404) {
          return (
            <div className="flex flex-col items-start gap-4">
              <ErrorState title="This lab no longer exists." />
              <Button variant="secondary" onClick={handleClose}>
                Close
              </Button>
            </div>
          );
        }
        return (
          <ErrorState
            title="The lab could not be loaded."
            error={labQuery.error}
            retrying={labQuery.isFetching}
            onRetry={() => void labQuery.refetch()}
          />
        );
      }
      return <DrawerFormSkeleton fields={4} />;
    }

    const taskSummaries = tasks.map((task) => ({
      title: task.title,
      stepTitles: task.steps.map((entry) => entry.step.title),
    }));
    const savedStepIds = new Set(
      (lab?.spec?.tasks ?? []).flatMap((task) => task.steps.map((step) => step.id)),
    );
    const selectedTask =
      resolved?.kind === 'task' ? tasks.find((task) => task.key === resolved.key) : undefined;
    const stepLocation = resolved?.kind === 'step' ? locateStep(resolved.key) : null;
    const selectedStep = stepLocation
      ? tasks[stepLocation.taskIndex].steps[stepLocation.stepIndex]
      : undefined;
    const taskIndex = selectedTask ? tasks.indexOf(selectedTask) : -1;
    const specProblem = lab?.specStatus === 'invalid' && !specChanged;
    // Tabs that hold a problem swap their glyph for an error mark (no banner, no layout shift).
    const flaggedTabs = new Set<LabEditorTab>(problems.map((row) => row.tab));
    if (shownIssues.length > 0) flaggedTabs.add('tasks');
    const tabItems = TAB_ITEMS.map((item) =>
      flaggedTabs.has(item.id)
        ? { ...item, icon: 'error' as const, title: `${item.label}: needs attention` }
        : item,
    );

    return (
      <div className="flex flex-col gap-6">
        {renderHeader(lab)}
        {savedWarnings.length > 0 ? (
          <InlineAlert tone="warning" title="Saved with warnings">
            <ul className="list-disc pl-5">
              {savedWarnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </InlineAlert>
        ) : null}
        <FieldError
          message={currentFailure && serverIssues.length === 0 ? currentFailure.message : undefined}
        />

        <TabSwitcher
          className="self-start"
          items={tabItems}
          value={tab}
          ariaLabel="Lab editor section"
          onChange={changeTab}
        />

        {tab === 'details' ? (
          <LabDetailsTab
            values={session.values}
            issues={formProblemsShown}
            disabled={saving}
            slug={lab?.slug ?? null}
            difficulties={difficultyOptions}
            categories={categoryOptions}
            onChange={(values) => patch({ values })}
          />
        ) : null}

        {tab === 'environment' ? (
          <LabEnvironmentTab
            values={session.values}
            issues={formProblemsShown}
            disabled={saving}
            surface={draft?.surface ?? null}
            surfaceIssue={
              fieldIssues.surface ??
              fieldIssues['surface.servicePort'] ??
              fieldIssues['surface.primary']
            }
            surfaceEditable={draft !== null}
            onSurfaceChange={changeSurface}
            images={imagesQuery.data}
            imagesLoading={imagesQuery.isPending}
            imagesError={imagesQuery.isError ? imagesQuery.error : null}
            onRetryImages={() => void imagesQuery.refetch()}
            syncing={syncImages.isPending}
            onSync={handleSync}
            onChange={(values) => patch({ values })}
          />
        ) : null}

        {tab === 'scenario' ? (
          <ScenarioEditor
            value={scenarioValue}
            issues={fieldIssues}
            disabled={saving}
            onChange={changeScenario}
          />
        ) : null}

        {tab === 'tasks' ? (
          <div className="flex flex-col gap-6">
            {specProblem && lab ? (
              <InlineAlert tone="warning" title="The saved spec is invalid">
                {lab.specIssues.length > 0
                  ? 'Learners cannot start this lab until it is saved again. Issues:'
                  : 'Learners cannot start this lab until it is saved again.'}
                {lab.specIssues.length > 0 ? (
                  <ul className="mt-1 list-disc pl-5">
                    {lab.specIssues.slice(0, MAX_SUMMARY_ROWS).map((issue) => (
                      <li key={`${issue.path}-${issue.message}`}>
                        {issue.path ? `${issue.path}: ` : ''}
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </InlineAlert>
            ) : null}
            <SpecIssues
              issues={shownIssues}
              warnings={warnings}
              tasks={taskSummaries}
              heading="Spec issues"
              maxRows={MAX_SPEC_ISSUE_ROWS}
            />
            {freshValidation?.failed ? (
              <FieldError message="The spec could not be checked. Changes can still be saved." />
            ) : null}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
              <div className="min-w-0 lg:sticky lg:top-0 lg:max-h-[calc(100dvh-10rem)] lg:self-start lg:overflow-y-auto">
                <TaskStepList
                  tasks={tasks}
                  selection={resolved}
                  flaggedKeys={flaggedKeys}
                  disabled={saving}
                  onSelect={setSelection}
                  onReorderTasks={reorderTasks}
                  onReorderSteps={reorderSteps}
                  onAddTask={addTask}
                  onDeleteTask={deleteTask}
                  onAddStep={addStep}
                  onDuplicateStep={duplicateStep}
                  onDeleteStep={deleteStep}
                />
              </div>
              {selectedTask ? (
                <TaskEditor
                  key={selectedTask.key}
                  entry={selectedTask}
                  issues={relativeIssues(fieldIssues, `tasks.${taskIndex}.`)}
                  disabled={saving}
                  onChange={(next) => replaceTask(selectedTask.key, () => next)}
                />
              ) : selectedStep && stepLocation ? (
                <StepEditor
                  key={selectedStep.key}
                  labId={labId}
                  savedStepIds={savedStepIds}
                  dirty={dirty}
                  entry={selectedStep}
                  issues={relativeIssues(
                    fieldIssues,
                    `tasks.${stepLocation.taskIndex}.steps.${stepLocation.stepIndex}.`,
                  )}
                  imagePorts={
                    (imagesQuery.data ?? []).find(
                      (image) => String(image.imageId) === session.values.imageId,
                    )?.exposedPorts
                  }
                  labServicePort={
                    draft?.surface?.primary === 'service' ? draft.surface.servicePort : undefined
                  }
                  disabled={saving}
                  onChange={(next) => updateStep(tasks[stepLocation.taskIndex].key, next)}
                />
              ) : null}
            </div>
          </div>
        ) : null}

        {tab === 'walkthrough' ? (
          <LabWalkthroughTab
            values={session.values}
            issues={formProblemsShown}
            disabled={saving}
            onChange={(values) => patch({ values })}
          />
        ) : null}

        {tab === 'json' ? (
          <div className="flex flex-col gap-3">
            <SpecIssues
              issues={shownIssues}
              warnings={warnings}
              tasks={taskSummaries}
              heading="Spec issues"
            />
            <Textarea
              label="Spec JSON"
              mono
              rows={28}
              spellCheck={false}
              value={session.jsonText}
              disabled={saving}
              onChange={(event) => patch({ jsonText: event.target.value, jsonErrors: [] })}
            />
            {session.jsonErrors.length > 0 ? (
              <InlineAlert tone="error" title="The JSON cannot be applied">
                <ul className="list-disc pl-5">
                  {session.jsonErrors.map((message) => (
                    <li key={message}>{message}</li>
                  ))}
                </ul>
              </InlineAlert>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="ghost"
                disabled={!jsonUnapplied}
                onClick={() => patch({ jsonText: specJson, jsonErrors: [] })}
              >
                Discard edits
              </Button>
              <Button variant="secondary" disabled={!jsonUnapplied} onClick={() => applyJson()}>
                Apply
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <Drawer
        open={open}
        onClose={handleClose}
        title={creating ? 'New lab' : (lab?.labName ?? 'Lab')}
        size="xl"
        dirty={dirty}
        busy={saving}
        footer={footer}
      >
        {renderBody()}
      </Drawer>
      <ConfirmDialog
        open={confirmInUse !== null}
        title="Learners are running this lab"
        message={
          confirmInUse
            ? `${pluralize(confirmInUse.liveInstances, 'learner environment is', 'learner environments are')} running this lab. Saving changes to its spec, image or size can affect them. Save anyway?`
            : ''
        }
        confirmLabel="Save anyway"
        tone="warning"
        onCancel={() => setConfirmInUse(null)}
        onConfirm={() => {
          const pending = confirmInUse;
          setConfirmInUse(null);
          if (pending && labId !== null) {
            void runUpdate(labId, pending.payload, pending.snapshot, true, saveKey);
          }
        }}
      />
    </>
  );
}

/** Keeps a selection only while the task or step still exists. */
function resolveSelection(tasks: TaskDraft[], selection: Selection | null): Selection | null {
  if (!selection) return null;
  if (selection.kind === 'task') {
    return tasks.some((task) => task.key === selection.key) ? selection : null;
  }
  return tasks.some((task) => task.steps.some((entry) => entry.key === selection.key))
    ? selection
    : null;
}

export { LabSpecDrawer as LabDrawer };
