import { useId, useState } from 'react';
import {
  Button,
  ConfirmDialog,
  Input,
  NumberInput,
  Select,
  type SelectOptionItem,
  TabSwitcher,
  type TabSwitcherItem,
} from '@/shared/components';
import type { LabStepKind, LabStepSurface, LabStepV2 } from '@/features/labs/types/labSpec';
import { LAB_STEP_DEFAULTS } from '../question/defaults';
import { CommandListField } from '../fields/CommandListField';
import { MarkdownField } from '../fields/MarkdownField';
import { PenaltyFields } from '../fields/PenaltyFields';
import { AnswerEditor } from './AnswerEditor';
import { CheckEditor } from './CheckEditor';
import { HintsEditor } from './HintsEditor';
import {
  emptyCheck,
  MAX_INSTRUCTIONS_LENGTH,
  MAX_SETUP_COMMAND_LENGTH,
  MAX_STEP_SETUP,
  MAX_TITLE_LENGTH,
  rowIssues,
  STEP_ID_MAX_LENGTH,
  type StepDraft,
} from './labSpecSchema';
import { TestRunPanel } from './TestRunPanel';

// One step of the spec. Task steps carry a check (tested with "Test run" in the admin's own
// lab environment); question steps carry accepted answers and penalties. The id follows the
// step's position (`t1-s2`) until the author edits it (`entry.autoId`). `issues` are messages
// relative to the step. Switching the kind asks first when it would drop a check or answers.

export interface StepEditorProps {
  /** Null while the lab is not saved yet (no test run). */
  labId: number | null;
  /** Step ids of the saved spec: only these can be test-run. */
  savedStepIds: ReadonlySet<string>;
  /** The draft differs from the saved lab, so a test run uses the saved version. */
  dirty: boolean;
  entry: StepDraft;
  issues: Record<string, string>;
  /** Ports the lab image exposes; the Web UI step views are offered only when there is one. */
  imagePorts?: ReadonlyArray<{ port: number; label: string }>;
  /** Port of the lab-level environment view, inherited by a Web UI step without its own port. */
  labServicePort?: number;
  disabled?: boolean;
  onChange: (next: StepDraft) => void;
}

const KIND_ITEMS: ReadonlyArray<TabSwitcherItem<LabStepKind>> = [
  { id: 'task', label: 'Task', icon: 'terminal' },
  { id: 'question', label: 'Question', icon: 'quiz' },
];

/** True when the check or the answers hold something the author typed. */
function hasKindContent(step: StepDraft['step']): boolean {
  const check = step.check;
  if (check) {
    const text = check.type === 'command' || check.type === 'output' ? check.command : check.path;
    if (text.trim() !== '') return true;
  }
  return (step.answer?.accepted ?? []).some((answer) => answer.trim() !== '');
}

export function StepEditor({
  labId,
  savedStepIds,
  dirty,
  entry,
  issues,
  imagePorts = [],
  labServicePort,
  disabled = false,
  onChange,
}: StepEditorProps) {
  const idPrefix = `step-${useId()}`;
  const step = entry.step;
  const [pendingKind, setPendingKind] = useState<LabStepKind | null>(null);

  function setStep(next: LabStepV2) {
    onChange({ ...entry, step: next });
  }

  function changeTitle(title: string) {
    setStep({ ...step, title });
  }

  function changeId(id: string) {
    onChange({ ...entry, autoId: false, step: { ...step, id } });
  }

  function requestKind(kind: LabStepKind) {
    if (kind === step.kind) return;
    if (hasKindContent(step)) setPendingKind(kind);
    else changeKind(kind);
  }

  function changeKind(kind: LabStepKind) {
    if (kind === step.kind) return;
    if (kind === 'task') {
      setStep({
        ...step,
        kind,
        check: step.check ?? emptyCheck(),
        answer: undefined,
        wrongPenalty: 0,
        guessPenalty: 0,
      });
      return;
    }
    setStep({
      ...step,
      kind,
      check: undefined,
      answer: step.answer ?? { accepted: [''], normalize: 'trim_lower' },
      wrongPenalty: LAB_STEP_DEFAULTS.wrongPenalty,
      guessPenalty: LAB_STEP_DEFAULTS.guessPenalty,
    });
  }

  // Step view: which environment tabs the learner gets on this step. Web UI views need a port
  // the image exposes (or one already set), so they are offered only then.
  const viewValue: LabStepSurface = step.surface ?? 'terminal';
  const hasWebUi = imagePorts.length > 0 || viewValue !== 'terminal';
  const viewOptions: SelectOptionItem[] = [
    { value: 'terminal', label: 'Terminal' },
    ...(hasWebUi
      ? [
          { value: 'gui', label: 'Web UI' },
          { value: 'both', label: 'Terminal and Web UI' },
        ]
      : []),
  ];
  const stepPort = step.servicePort ?? labServicePort ?? imagePorts[0]?.port;
  const portOptions: SelectOptionItem[] = [
    ...imagePorts.map((port) => ({
      value: String(port.port),
      label: `${port.port} ${port.label}`,
    })),
    ...(stepPort !== undefined && !imagePorts.some((port) => port.port === stepPort)
      ? [{ value: String(stepPort), label: `${stepPort} (not on this image)` }]
      : []),
  ];

  function changeView(next: LabStepSurface) {
    if (next === 'terminal') {
      setStep({ ...step, surface: undefined, servicePort: undefined });
      return;
    }
    const needsOwnPort = step.servicePort === undefined && labServicePort === undefined;
    setStep({
      ...step,
      surface: next,
      servicePort: needsOwnPort ? imagePorts[0]?.port : step.servicePort,
    });
  }

  const check = step.check ?? emptyCheck();
  const setupRowErrors = rowIssues(issues, 'setup', step.setup.length);

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section className="flex flex-col gap-4">
        <h3 className="text-base font-semibold text-card-foreground">Details</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Input
            id={`${idPrefix}-title`}
            label="Title"
            required
            maxLength={MAX_TITLE_LENGTH}
            value={step.title}
            disabled={disabled}
            error={issues.title}
            onChange={(event) => changeTitle(event.target.value)}
          />
          <Input
            id={`${idPrefix}-id`}
            label="Step id"
            required
            className="font-mono"
            spellCheck={false}
            autoComplete="off"
            maxLength={STEP_ID_MAX_LENGTH}
            value={step.id}
            disabled={disabled}
            error={issues.id}
            hint={entry.autoId ? 'Follows the position until edited.' : undefined}
            onChange={(event) => changeId(event.target.value)}
          />
        </div>
        {entry.autoId ? null : (
          <div>
            <Button
              variant="ghost"
              size="sm"
              iconName="refresh"
              disabled={disabled}
              onClick={() => onChange({ ...entry, autoId: true })}
            >
              Use the automatic id
            </Button>
          </div>
        )}

        <div className="flex flex-col gap-2">
          <span className="input-label">Kind</span>
          <TabSwitcher
            className="self-start"
            items={KIND_ITEMS}
            value={step.kind}
            ariaLabel="Step kind"
            onChange={requestKind}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            id={`${idPrefix}-view`}
            label="Step view"
            options={viewOptions}
            value={viewValue}
            disabled={disabled}
            error={issues.surface}
            hint={
              hasWebUi
                ? 'The tabs learners get while on this step. Web UI hides the terminal tab; Terminal and Web UI shows both.'
                : 'The lab image exposes no web port, so steps use the terminal.'
            }
            onChange={(event) => changeView(event.target.value as LabStepSurface)}
          />
          {viewValue !== 'terminal' && portOptions.length > 1 ? (
            <Select
              id={`${idPrefix}-port`}
              label="Web UI port"
              options={portOptions}
              value={stepPort === undefined ? '' : String(stepPort)}
              disabled={disabled}
              error={issues.servicePort}
              onChange={(event) => setStep({ ...step, servicePort: Number(event.target.value) })}
            />
          ) : null}
        </div>
        {viewValue !== 'terminal' && portOptions.length <= 1 && issues.servicePort ? (
          <p role="alert" className="input-error field-error">
            {issues.servicePort}
          </p>
        ) : null}

        <MarkdownField
          id={`${idPrefix}-instructions`}
          label="Instructions"
          required
          value={step.instructions}
          maxLength={MAX_INSTRUCTIONS_LENGTH}
          rows={8}
          disabled={disabled}
          error={issues.instructions}
          onChange={(instructions) => setStep({ ...step, instructions })}
        />

        <CommandListField
          id={`${idPrefix}-setup`}
          label="Setup commands"
          values={step.setup}
          maxItems={MAX_STEP_SETUP}
          maxLength={MAX_SETUP_COMMAND_LENGTH}
          addLabel="Add setup command"
          errors={setupRowErrors}
          error={issues.setup}
          disabled={disabled}
          onChange={(setup) => setStep({ ...step, setup })}
        />
      </section>

      <section className="flex flex-col gap-4">
        <h3 className="text-base font-semibold text-card-foreground">Scoring</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <NumberInput
            id={`${idPrefix}-points`}
            label="Points"
            name="points"
            value={step.points}
            disabled={disabled}
            error={issues.points}
            onValueChange={(points) => setStep({ ...step, points: points ?? Number.NaN })}
          />
          <NumberInput
            id={`${idPrefix}-hint-cost`}
            label="Hint cost"
            name="hintCost"
            value={step.hintCost}
            disabled={disabled}
            error={issues.hintCost}
            onValueChange={(hintCost) => setStep({ ...step, hintCost: hintCost ?? Number.NaN })}
          />
        </div>
        {step.kind === 'question' ? (
          <PenaltyFields
            showGuess
            wrongPenalty={step.wrongPenalty}
            guessPenalty={step.guessPenalty}
            disabled={disabled}
            errors={{ wrongPenalty: issues.wrongPenalty, guessPenalty: issues.guessPenalty }}
            onChange={(next) =>
              setStep({
                ...step,
                wrongPenalty: next.wrongPenalty ?? Number.NaN,
                guessPenalty: next.guessPenalty ?? Number.NaN,
              })
            }
          />
        ) : null}
      </section>

      <HintsEditor
        hints={step.hints}
        issues={issues}
        disabled={disabled}
        onChange={(hints) => setStep({ ...step, hints })}
      />

      {step.kind === 'task' ? (
        <section className="flex flex-col gap-4">
          <h3 className="text-base font-semibold text-card-foreground">Check</h3>
          <CheckEditor
            value={check}
            errors={issues}
            disabled={disabled}
            onChange={(next) => setStep({ ...step, check: next })}
          />
          <TestRunPanel
            labId={labId}
            stepId={step.id}
            saved={savedStepIds.has(step.id)}
            dirty={dirty}
            disabled={disabled}
          />
        </section>
      ) : (
        <section className="flex flex-col gap-4">
          <h3 className="text-base font-semibold text-card-foreground">Answer</h3>
          <AnswerEditor
            answer={step.answer ?? { accepted: [], normalize: 'trim_lower' }}
            issues={issues}
            disabled={disabled}
            onChange={(answer) => setStep({ ...step, answer })}
          />
        </section>
      )}

      <ConfirmDialog
        open={pendingKind !== null}
        title={pendingKind === 'question' ? 'Change to a question?' : 'Change to a task?'}
        message={
          pendingKind === 'question'
            ? 'A question step has accepted answers instead of a check. The check of this step will be removed.'
            : 'A task step has a check instead of accepted answers. The accepted answers of this step will be removed.'
        }
        confirmLabel="Change kind"
        tone="warning"
        onCancel={() => setPendingKind(null)}
        onConfirm={() => {
          if (pendingKind) changeKind(pendingKind);
          setPendingKind(null);
        }}
      />
    </div>
  );
}
