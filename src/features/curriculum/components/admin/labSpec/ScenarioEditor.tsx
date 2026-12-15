import { useId } from 'react';
import {
  FieldError,
  NumberInput,
  Switch,
  TabSwitcher,
  type TabSwitcherItem,
} from '@/shared/components';
import type { LabMode } from '@/features/labs/types/labSpec';
import { CommandListField } from '../fields/CommandListField';
import { MarkdownField } from '../fields/MarkdownField';
import {
  MAX_INSTRUCTIONS_LENGTH,
  MAX_SCENARIO_SETUP,
  MAX_SETUP_COMMAND_LENGTH,
} from './labSpecSchema';

// Scenario tab of the lab spec: mode, intro, scenario setup commands, break-fix
// verification and the completion bonus. Controlled; `issues` are messages keyed by full spec path.

export interface ScenarioValue {
  mode: LabMode;
  intro: string;
  setup: string[];
  completionBonus: number;
  verifyBrokenFirst: boolean;
}

export interface ScenarioEditorProps {
  value: ScenarioValue;
  onChange: (next: ScenarioValue) => void;
  issues: Record<string, string>;
  disabled?: boolean;
}

const MODE_ITEMS: ReadonlyArray<TabSwitcherItem<LabMode>> = [
  { id: 'guided', label: 'Guided', icon: 'walkthrough' },
  { id: 'break_fix', label: 'Break-fix', icon: 'bug' },
];

const MODE_HINTS: Record<LabMode, string> = {
  guided: 'Learners follow the steps in order; the environment starts in a working state.',
  break_fix:
    'The setup commands break the environment; learners diagnose and repair it step by step.',
};

export function ScenarioEditor({ value, onChange, issues, disabled = false }: ScenarioEditorProps) {
  const idPrefix = `scenario-${useId()}`;
  const setupRowErrors = value.setup.map((_, index) => issues[`scenario.setup.${index}`]);

  return (
    <section className="flex flex-col gap-4">
      <h3 className="text-base font-semibold text-card-foreground">Scenario</h3>

      <div className="flex flex-col gap-2">
        <span className="input-label">Mode</span>
        <TabSwitcher
          className="self-start"
          items={MODE_ITEMS}
          value={value.mode}
          ariaLabel="Lab mode"
          onChange={(mode) =>
            onChange({
              ...value,
              mode,
              verifyBrokenFirst: mode === 'break_fix' ? value.verifyBrokenFirst : false,
            })
          }
        />
        <p className="text-sm text-muted">{MODE_HINTS[value.mode]}</p>
        <FieldError id={`${idPrefix}-mode-error`} message={issues.mode} />
      </div>

      <MarkdownField
        id={`${idPrefix}-intro`}
        label="Introduction"
        value={value.intro}
        maxLength={MAX_INSTRUCTIONS_LENGTH}
        rows={6}
        disabled={disabled}
        error={issues['scenario.intro']}
        onChange={(intro) => onChange({ ...value, intro })}
      />

      <CommandListField
        id={`${idPrefix}-setup`}
        label="Setup commands"
        values={value.setup}
        maxItems={MAX_SCENARIO_SETUP}
        maxLength={MAX_SETUP_COMMAND_LENGTH}
        addLabel="Add setup command"
        errors={setupRowErrors}
        error={issues['scenario.setup']}
        disabled={disabled}
        onChange={(setup) => onChange({ ...value, setup })}
      />

      {value.mode === 'break_fix' ? (
        <div className="flex flex-col gap-1">
          <Switch
            label="Verify the lab is broken first"
            checked={value.verifyBrokenFirst}
            disabled={disabled}
            error={issues['scenario.verifyBrokenFirst']}
            onCheckedChange={(verifyBrokenFirst) => onChange({ ...value, verifyBrokenFirst })}
          />
          <p className="text-sm text-muted">
            After the setup commands run, every task step check must fail. Otherwise starting the
            lab is refused as misconfigured.
          </p>
        </div>
      ) : null}

      <NumberInput
        id={`${idPrefix}-bonus`}
        label="Completion bonus"
        name="completionBonus"
        value={value.completionBonus}
        disabled={disabled}
        error={issues.completionBonus}
        onValueChange={(next) => onChange({ ...value, completionBonus: next ?? Number.NaN })}
      />
    </section>
  );
}
