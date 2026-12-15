import type {
  AdminLabDetailDto,
  CreateAdminLabPayload,
  UpdateAdminLabPayload,
} from '@/features/labs/types/admin';
import type { LabSpecV3 } from '@/features/labs/types/labSpec';
import { safeHttpUrl } from '@/shared/utils';

// Non-spec part of the lab editor (details, environment, walkthrough): the form values, the
// client rules (mirror of `createLabSchema`) and the request payloads. The spec has its own
// draft model in `labSpecSchema.ts`.

export const LAB_NAME_MIN = 3;
export const LAB_NAME_MAX = 100;
export const SLUG_MIN = 3;
export const SLUG_MAX = 100;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const DESCRIPTION_MAX = 5000;
export const WALKTHROUGH_MAX = 500_000;
export const CPU_MIN = 1;
export const CPU_MAX = 8;
export const RAM_MIN = 256;
export const RAM_MAX = 16384;
export const HOURS_MAX = 10000;

/** Lowercase kebab suggestion for a lab name (what the server would derive). */
export function slugifyLabName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/g, '');
}

export interface LabFormValues {
  labName: string;
  /** Create only: URL name. Follows the name until the author edits it (`slugEdited`). */
  slug: string;
  slugEdited: boolean;
  description: string;
  /** Select value; empty until chosen. */
  difficultyId: string;
  /** Select value; empty = no category. */
  categoryId: string;
  estimatedHours: number | null;
  isPremium: boolean;
  networkDiagramUrl: string;
  /** Select value; empty = no image. */
  imageId: string;
  /** Empty = the image default. */
  cpuCores: number | null;
  ramMb: number | null;
  walkthroughMd: string;
}

export type LabFormTab = 'details' | 'environment' | 'walkthrough';

/** Which tab shows the field, so a problem summary can point there. */
export const FIELD_TAB: Record<keyof LabFormValues, LabFormTab> = {
  labName: 'details',
  slug: 'details',
  slugEdited: 'details',
  description: 'details',
  difficultyId: 'details',
  categoryId: 'details',
  estimatedHours: 'details',
  isPremium: 'details',
  networkDiagramUrl: 'details',
  imageId: 'environment',
  cpuCores: 'environment',
  ramMb: 'environment',
  walkthroughMd: 'walkthrough',
};

export const FIELD_LABEL: Record<keyof LabFormValues, string> = {
  labName: 'Lab name',
  slug: 'Slug',
  slugEdited: 'Slug',
  description: 'Description',
  difficultyId: 'Difficulty',
  categoryId: 'Category',
  estimatedHours: 'Estimated hours',
  isPremium: 'Premium',
  networkDiagramUrl: 'Network diagram URL',
  imageId: 'Image',
  cpuCores: 'CPU cores',
  ramMb: 'RAM',
  walkthroughMd: 'Walkthrough',
};

export function emptyFormValues(): LabFormValues {
  return {
    labName: '',
    slug: '',
    slugEdited: false,
    description: '',
    difficultyId: '',
    categoryId: '',
    estimatedHours: 1,
    isPremium: false,
    networkDiagramUrl: '',
    imageId: '',
    cpuCores: null,
    ramMb: null,
    walkthroughMd: '',
  };
}

export function toFormValues(lab: AdminLabDetailDto): LabFormValues {
  return {
    labName: lab.labName,
    slug: lab.slug,
    slugEdited: false,
    description: lab.description ?? '',
    difficultyId: String(lab.difficultyId),
    categoryId: lab.categoryId === null ? '' : String(lab.categoryId),
    estimatedHours: lab.estimatedHours,
    isPremium: lab.isPremium,
    networkDiagramUrl: lab.networkDiagramUrl ?? '',
    imageId: lab.imageId === null ? '' : String(lab.imageId),
    cpuCores: lab.cpuCores,
    ramMb: lab.ramMb,
    walkthroughMd: lab.walkthroughMd ?? '',
  };
}

function range(value: number | null, min: number, max: number): string | undefined {
  if (value === null) return undefined;
  return Number.isInteger(value) && value >= min && value <= max
    ? undefined
    : `Use a whole number from ${min} to ${max}.`;
}

/** Client rules; the keys are form field names. Empty when the values are valid. */
export function formIssues(values: LabFormValues): Partial<Record<keyof LabFormValues, string>> {
  const issues: Partial<Record<keyof LabFormValues, string>> = {};
  const name = values.labName.trim();
  if (name.length < LAB_NAME_MIN) issues.labName = `Use at least ${LAB_NAME_MIN} characters.`;
  else if (name.length > LAB_NAME_MAX) issues.labName = `Use at most ${LAB_NAME_MAX} characters.`;
  if (values.slugEdited && values.slug !== '') {
    if (values.slug.length < SLUG_MIN || values.slug.length > SLUG_MAX) {
      issues.slug = `Use ${SLUG_MIN} to ${SLUG_MAX} characters.`;
    } else if (!SLUG_PATTERN.test(values.slug)) {
      issues.slug = 'Use lowercase letters, numbers and single hyphens, for example my-first-lab.';
    }
  }
  if (values.description.length > DESCRIPTION_MAX) {
    issues.description = `Use at most ${DESCRIPTION_MAX} characters.`;
  }
  if (values.difficultyId === '') issues.difficultyId = 'Choose a difficulty.';
  if (values.estimatedHours === null) issues.estimatedHours = 'Enter a number of hours.';
  else if (
    !Number.isInteger(values.estimatedHours) ||
    values.estimatedHours < 0 ||
    values.estimatedHours > HOURS_MAX
  ) {
    issues.estimatedHours = `Use whole hours from 0 to ${HOURS_MAX}.`;
  }
  const url = values.networkDiagramUrl.trim();
  if (url !== '' && safeHttpUrl(url) === null) issues.networkDiagramUrl = 'Use an http(s) URL.';
  const cpu = range(values.cpuCores, CPU_MIN, CPU_MAX);
  if (cpu) issues.cpuCores = cpu;
  const ram = range(values.ramMb, RAM_MIN, RAM_MAX);
  if (ram) issues.ramMb = ram;
  if (values.walkthroughMd.length > WALKTHROUGH_MAX) {
    issues.walkthroughMd = `Use at most ${WALKTHROUGH_MAX} characters.`;
  }
  return issues;
}

export function formKey(values: LabFormValues): string {
  return JSON.stringify(values);
}

function fullPayload(values: LabFormValues): CreateAdminLabPayload {
  const description = values.description.trim();
  const url = values.networkDiagramUrl.trim();
  const slug = values.slugEdited ? values.slug.trim() : '';
  return {
    labName: values.labName.trim(),
    // Only a slug the author typed is sent; otherwise the server picks a free one.
    ...(slug === '' ? {} : { slug }),
    description: description === '' ? null : values.description,
    difficultyId: Number(values.difficultyId),
    categoryId: values.categoryId === '' ? null : Number(values.categoryId),
    estimatedHours: values.estimatedHours ?? 0,
    isPremium: values.isPremium,
    networkDiagramUrl: url === '' ? null : url,
    imageId: values.imageId === '' ? null : Number(values.imageId),
    cpuCores: values.cpuCores,
    ramMb: values.ramMb,
    walkthroughMd: values.walkthroughMd.trim() === '' ? null : values.walkthroughMd,
  };
}

/** Create body: every field, plus the spec when the author wrote one. */
export function createPayload(
  values: LabFormValues,
  spec: LabSpecV3 | null,
): CreateAdminLabPayload {
  return spec ? { ...fullPayload(values), spec } : fullPayload(values);
}

/** Update body: only the fields that differ from the saved values, plus the spec when changed. */
export function updatePayload(
  values: LabFormValues,
  baseline: LabFormValues,
  spec: LabSpecV3 | null,
): UpdateAdminLabPayload {
  const next = fullPayload(values);
  const before = fullPayload(baseline);
  const payload: UpdateAdminLabPayload = {};
  for (const key of Object.keys(next) as Array<keyof CreateAdminLabPayload>) {
    if (key === 'spec') continue;
    if (JSON.stringify(next[key]) !== JSON.stringify(before[key])) {
      Object.assign(payload, { [key]: next[key] });
    }
  }
  if (spec) payload.spec = spec;
  return payload;
}
