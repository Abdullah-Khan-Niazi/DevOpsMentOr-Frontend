/**
 * Staff lab library and track DTOs (contract C§6.2), consumed by the admin
 * labs page, the curriculum control panel and the lab spec editor.
 */

import type { LabSpecIssue, LabSpecStatus, LabSpecV3 } from './labSpec';

export type AdminLabType = 'pro_lab' | 'sherlock' | 'vip_lab';

export interface AdminLabUsageDto {
  /** Module item (spine row) ids that reference this lab. */
  itemIds: number[];
  activeInstances: number;
  completions: number;
  learnersWithProgress: number;
}

export interface AdminLabDto {
  labId: number;
  labName: string;
  slug: string;
  description: string | null;
  difficultyId: number;
  difficultyName: string | null;
  categoryId: number | null;
  categoryName: string | null;
  labType: AdminLabType;
  isActive: boolean;
  isPremium: boolean;
  estimatedHours: number;
  networkDiagramUrl: string | null;
  imageId: number | null;
  imageName: string | null;
  /** Per-lab overrides; null = the image default. */
  cpuCores: number | null;
  ramMb: number | null;
  hasWalkthrough: boolean;
  specStatus: LabSpecStatus;
  taskCount: number;
  stepCount: number;
  /** The single readiness definition: valid v3 spec AND image set AND image active. */
  ready: boolean;
  usage: AdminLabUsageDto;
  createdAt: string;
  updatedAt: string;
}

export interface AdminLabDetailDto extends AdminLabDto {
  /** Full spec with secrets (admin only); null when missing or invalid. */
  spec: LabSpecV3 | null;
  specIssues: LabSpecIssue[];
  walkthroughMd: string | null;
}

/** `PATCH /admin/labs/:labId` response. */
export interface AdminLabSaveDto {
  lab: AdminLabDetailDto;
  warnings: string[];
  liveInstances: number;
}

/** `GET /admin/labs/:labId/export` (the seed `lab.json` shape plus the walkthrough). */
export interface AdminLabExportDto {
  lab: {
    slug: string;
    title: string;
    description: string;
    difficulty: string;
    estimatedHours: number;
    image: string | null;
    cpuCores?: number;
    ramMb?: number;
    spec: LabSpecV3 | null;
  };
  walkthroughMd: string | null;
}

export interface LabImagePort {
  port: number;
  label: string;
}

export interface LabImageDto {
  imageId: number;
  name: string;
  reference: string;
  toolchain: string;
  description: string | null;
  shellUser: 'student' | 'root';
  exposedPorts: LabImagePort[];
  requiresSysbox: boolean;
  defaultCpu: number;
  defaultRamMb: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LabImageSyncResultDto {
  total: number;
  created: number;
  updated: number;
  deactivated: number;
  images: LabImageDto[];
}

export interface ValidateLabSpecResultDto {
  valid: boolean;
  issues: LabSpecIssue[];
  warnings: string[];
}

/** `POST /admin/labs` body. `spec` is validated server side (422 `LAB_SPEC_INVALID`). */
export interface CreateAdminLabPayload {
  labName: string;
  /** Lowercase kebab URL name; omit to let the server derive a free one from the name. */
  slug?: string;
  description?: string | null;
  difficultyId: number;
  categoryId?: number | null;
  estimatedHours: number;
  isPremium: boolean;
  networkDiagramUrl?: string | null;
  imageId?: number | null;
  cpuCores?: number | null;
  ramMb?: number | null;
  walkthroughMd?: string | null;
  spec?: LabSpecV3;
}

/** `PATCH /admin/labs/:labId` body (all fields optional; a partial save sends only what changed). */
export type UpdateAdminLabPayload = Partial<CreateAdminLabPayload>;

/** `POST /admin/labs/:labId/test-run` body. */
export interface TestRunPayload {
  stepId: string;
  reset?: boolean;
}

export interface TestRunServiceDto {
  port: number;
  label: string;
  url: string;
}

export interface TestRunResultDto {
  passed: boolean;
  reason: 'passed' | 'not_passed' | 'timeout';
  output: string;
  exitCode: number | null;
  statusCode: number | null;
  durationMs: number;
  ranSetupFor: string[];
  stepId: string;
  instanceId: number;
  fresh: boolean;
  terminalWsUrl: string;
  services: TestRunServiceDto[];
}

/* ── Tracks ──────────────────────────────────────────────────────────── */

export interface AdminTrackDto {
  trackId: number;
  trackName: string;
  slug: string;
  description: string | null;
  difficultyId: number;
  categoryId: number | null;
  isActive: boolean;
  isPremium: boolean;
  /** Computed server side from the lab items in the track's courses. */
  totalLabs: number;
  courseCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTrackContentDto {
  courseId: number;
  title: string;
  isPublished: boolean;
  displayOrder: number;
  required: boolean;
  moduleCount: number;
  itemCount: number;
}

export interface AdminTrackDetailDto extends AdminTrackDto {
  content: AdminTrackContentDto[];
}

export interface CreateTrackPayload {
  trackName: string;
  slug: string;
  description?: string;
  difficultyId: number;
  categoryId?: number;
  isPremium?: boolean;
}

export interface UpdateTrackPayload {
  trackName?: string;
  slug?: string;
  description?: string | null;
  difficultyId?: number;
  categoryId?: number | null;
  isActive?: boolean;
  isPremium?: boolean;
}
