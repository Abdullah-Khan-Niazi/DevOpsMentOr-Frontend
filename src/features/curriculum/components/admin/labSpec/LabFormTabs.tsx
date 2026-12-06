import { useId } from 'react';
import {
  Button,
  ErrorState,
  Icon,
  Input,
  NumberInput,
  Select,
  Switch,
  Textarea,
  type SelectOptionItem,
} from '@/shared/components';
import type { LabImageDto } from '@/features/labs/types/admin';
import { MarkdownField } from '../fields/MarkdownField';
import {
  CPU_MAX,
  CPU_MIN,
  DESCRIPTION_MAX,
  LAB_NAME_MAX,
  RAM_MAX,
  RAM_MIN,
  WALKTHROUGH_MAX,
  type LabFormValues,
} from './labForm';

// The three form tabs of the lab editor that are not the spec: Details, Environment and
// Walkthrough. All controlled; `issues` are messages keyed by form field name.

type FieldIssues = Partial<Record<keyof LabFormValues, string>>;

interface TabProps {
  values: LabFormValues;
  issues: FieldIssues;
  disabled?: boolean;
  onChange: (next: LabFormValues) => void;
}

/* ── Details ───────────────────────────────────────────────────────────── */

export interface LabDetailsTabProps extends TabProps {
  slug: string | null;
  difficulties: SelectOptionItem[];
  categories: SelectOptionItem[];
}

export function LabDetailsTab({
  values,
  issues,
  disabled = false,
  onChange,
  slug,
  difficulties,
  categories,
}: LabDetailsTabProps) {
  const id = useId();
  return (
    <section className="flex min-w-0 flex-col gap-4">
      <Input
        id={`${id}-name`}
        label="Lab name"
        required
        maxLength={LAB_NAME_MAX}
        value={values.labName}
        disabled={disabled}
        error={issues.labName}
        onChange={(event) => onChange({ ...values, labName: event.target.value })}
      />
      <Input
        label="Slug"
        value={slug ?? 'Created from the name'}
        readOnly
        className="font-mono"
        hint={slug ? 'The slug is fixed once the lab exists.' : undefined}
      />
      <Textarea
        id={`${id}-description`}
        label="Description"
        rows={4}
        maxLength={DESCRIPTION_MAX}
        value={values.description}
        disabled={disabled}
        error={issues.description}
        onChange={(event) => onChange({ ...values, description: event.target.value })}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Select
          id={`${id}-difficulty`}
          label="Difficulty"
          required
          placeholder="Choose a difficulty"
          options={difficulties}
          value={values.difficultyId}
          disabled={disabled}
          error={issues.difficultyId}
          onChange={(event) => onChange({ ...values, difficultyId: event.target.value })}
        />
        <Select
          id={`${id}-category`}
          label="Category"
          placeholder="No category"
          options={categories}
          value={values.categoryId}
          disabled={disabled}
          error={issues.categoryId}
          onChange={(event) => onChange({ ...values, categoryId: event.target.value })}
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <NumberInput
          id={`${id}-hours`}
          label="Estimated hours"
          required
          value={values.estimatedHours}
          disabled={disabled}
          error={issues.estimatedHours}
          onValueChange={(estimatedHours) => onChange({ ...values, estimatedHours })}
        />
        <Input
          id={`${id}-diagram`}
          label="Network diagram URL"
          placeholder="https://"
          value={values.networkDiagramUrl}
          disabled={disabled}
          error={issues.networkDiagramUrl}
          onChange={(event) => onChange({ ...values, networkDiagramUrl: event.target.value })}
        />
      </div>
      <Switch
        label="Premium lab"
        checked={values.isPremium}
        disabled={disabled}
        onCheckedChange={(isPremium) => onChange({ ...values, isPremium })}
      />
    </section>
  );
}

/* ── Environment ───────────────────────────────────────────────────────── */

export interface LabEnvironmentTabProps extends TabProps {
  images: LabImageDto[] | undefined;
  imagesLoading: boolean;
  imagesError: unknown;
  onRetryImages: () => void;
  syncing: boolean;
  onSync: () => void;
}

export function LabEnvironmentTab({
  values,
  issues,
  disabled = false,
  onChange,
  images,
  imagesLoading,
  imagesError,
  onRetryImages,
  syncing,
  onSync,
}: LabEnvironmentTabProps) {
  const id = useId();
  const list = images ?? [];
  const selected = list.find((image) => String(image.imageId) === values.imageId);
  const options: SelectOptionItem[] = list.map((image) => ({
    value: String(image.imageId),
    label: image.isActive ? image.name : `${image.name} (inactive)`,
    disabled: !image.isActive && String(image.imageId) !== values.imageId,
  }));

  return (
    <section className="flex min-w-0 flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64">
          {imagesError ? (
            <ErrorState
              compact
              title="Images could not be loaded"
              error={imagesError}
              onRetry={onRetryImages}
            />
          ) : (
            <Select
              id={`${id}-image`}
              label="Image"
              placeholder={imagesLoading ? 'Loading images' : 'Choose an image'}
              options={options}
              value={values.imageId}
              disabled={disabled || imagesLoading}
              error={issues.imageId}
              hint="The toolchain every learner environment of this lab starts from."
              onChange={(event) => onChange({ ...values, imageId: event.target.value })}
            />
          )}
        </div>
        <Button
          variant="secondary"
          iconName="sync"
          isLoading={syncing}
          statusLabels={{ loading: 'Syncing…' }}
          disabled={disabled}
          onClick={onSync}
        >
          Sync images
        </Button>
      </div>

      {selected ? (
        <dl className="grid grid-cols-1 gap-4 rounded-md bg-(--surface-hover) p-4 sm:grid-cols-2">
          <ReadOnly label="Toolchain" value={selected.toolchain} mono />
          <ReadOnly label="Learner shell user" value={selected.shellUser} mono />
          <ReadOnly
            label="Exposed ports"
            value={
              selected.exposedPorts.length === 0
                ? 'None'
                : selected.exposedPorts.map((port) => `${port.port} ${port.label}`).join(', ')
            }
          />
          <ReadOnly
            label="Defaults"
            value={`${selected.defaultCpu} CPU, ${selected.defaultRamMb} MB RAM${selected.requiresSysbox ? ', needs sysbox' : ''}`}
          />
          {selected.description ? (
            <div className="sm:col-span-2">
              <ReadOnly label="About" value={selected.description} />
            </div>
          ) : null}
          {selected.isActive ? null : (
            <p className="flex items-center gap-2 text-sm text-warning sm:col-span-2">
              <Icon name="warning" size={16} />
              <span>This image is inactive, so the lab cannot be activated with it.</span>
            </p>
          )}
        </dl>
      ) : null}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <NumberInput
          id={`${id}-cpu`}
          label="CPU cores"
          placeholder={selected ? `${selected.defaultCpu} (image default)` : 'Image default'}
          value={values.cpuCores}
          disabled={disabled}
          error={issues.cpuCores}
          onValueChange={(cpuCores) => onChange({ ...values, cpuCores })}
        />
        <NumberInput
          id={`${id}-ram`}
          label="RAM (MB)"
          placeholder={selected ? `${selected.defaultRamMb} (image default)` : 'Image default'}
          value={values.ramMb}
          disabled={disabled}
          error={issues.ramMb}
          onValueChange={(ramMb) => onChange({ ...values, ramMb })}
        />
      </div>
      <p className="text-sm text-muted">
        Leave the sizing empty to use the image default. Allowed: {CPU_MIN} to {CPU_MAX} cores,{' '}
        {RAM_MIN} to {RAM_MAX} MB.
      </p>
    </section>
  );
}

function ReadOnly({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="input-label">{label}</dt>
      <dd className={mono ? 'break-words font-mono text-sm' : 'break-words text-sm'}>{value}</dd>
    </div>
  );
}

/* ── Walkthrough ───────────────────────────────────────────────────────── */

export function LabWalkthroughTab({ values, issues, disabled = false, onChange }: TabProps) {
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <p className="text-sm text-muted">
        The full solution guide learners can open in the lab workspace. Leave it empty and learners
        see no Walkthrough tab.
      </p>
      <MarkdownField
        label="Walkthrough"
        value={values.walkthroughMd}
        maxLength={WALKTHROUGH_MAX}
        rows={24}
        disabled={disabled}
        error={issues.walkthroughMd}
        onChange={(walkthroughMd) => onChange({ ...values, walkthroughMd })}
      />
    </section>
  );
}
