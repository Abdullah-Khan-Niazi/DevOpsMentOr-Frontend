import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { useOptimisticMutation } from '@/shared/hooks';
import { adminLabsService } from '../services/adminLabsService';
import type {
  AdminLabDetailDto,
  AdminLabDto,
  CreateAdminLabPayload,
  LabImageDto,
  TestRunPayload,
  UpdateAdminLabPayload,
} from '../types/admin';
import type { LabSpecV3 } from '../types/labSpec';

// The single set of admin lab hooks. Cache keys: `adminLabs.list` (rows), `adminLabs.detail(id)`
// (full lab with spec) and `adminLabs.images`. Module items show each lab's readiness, so every
// lab write also invalidates the curriculum admin tree.

const CURRICULUM_ADMIN_ROOT = QUERY_KEYS.curriculumAdmin.all;

/* ── Queries ───────────────────────────────────────────────────────────── */

/** Staff lab library. */
export function useAdminLabs(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.adminLabs.list,
    queryFn: () => adminLabsService.list(),
    enabled,
    retry: false,
  });
}

/** Lab detail with the full spec and walkthrough (admin only). */
export function useAdminLab(labId: number, enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.adminLabs.detail(labId),
    queryFn: () => adminLabsService.get(labId),
    enabled: enabled && labId > 0,
    retry: false,
  });
}

/** Toolchain images (admin). */
export function useLabImages(enabled = true) {
  return useQuery({
    queryKey: QUERY_KEYS.adminLabs.images,
    queryFn: () => adminLabsService.listImages(),
    enabled,
    retry: false,
  });
}

/* ── Mutations ─────────────────────────────────────────────────────────── */

/** Live spec validation for the editor. Takes an abort signal for stale requests. */
export function useValidateLabSpec() {
  return useMutation({
    mutationFn: ({ spec, signal }: { spec: LabSpecV3; signal?: AbortSignal }) =>
      adminLabsService.validateSpec(spec, signal),
  });
}

/** Rescans the toolchain images; the images cache takes the result. */
export function useSyncLabImages() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => adminLabsService.syncImages(),
    onSuccess: (result) => {
      queryClient.setQueryData<LabImageDto[]>(QUERY_KEYS.adminLabs.images, result.images);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminLabs.list });
    },
  });
}

/** Creates a lab (details, image, walkthrough and an optional spec in one request). */
export function useCreateAdminLab() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateAdminLabPayload) => adminLabsService.create(payload),
    onSuccess: (lab) => {
      queryClient.setQueryData<AdminLabDetailDto>(QUERY_KEYS.adminLabs.detail(lab.labId), lab);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminLabs.list });
    },
  });
}

/**
 * Saves a lab (any subset of fields). Callers handle 409 `LAB_IN_USE` and resend with
 * `confirm: true`. Both caches take the returned lab.
 */
export function useUpdateAdminLab(labId: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      payload,
      confirm = false,
    }: {
      payload: UpdateAdminLabPayload;
      confirm?: boolean;
    }) => adminLabsService.update(labId, payload, confirm),
    onSuccess: ({ lab }) => {
      queryClient.setQueryData<AdminLabDetailDto>(QUERY_KEYS.adminLabs.detail(labId), lab);
      queryClient.setQueryData<AdminLabDto[]>(QUERY_KEYS.adminLabs.list, (old) =>
        old?.map((existing) => (existing.labId === labId ? lab : existing)),
      );
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminLabs.list });
      void queryClient.invalidateQueries({ queryKey: CURRICULUM_ADMIN_ROOT });
    },
  });
}

/**
 * Active switch. Optimistic on the lab list. Errors are not toasted here: `LAB_NOT_READY`
 * needs its own message, so the caller handles `onError`.
 */
export function useSetLabActive() {
  const queryClient = useQueryClient();
  return useOptimisticMutation<{ labId: number; isActive: boolean }, void, AdminLabDto[]>({
    mutationFn: ({ labId, isActive }) => adminLabsService.setActive(labId, isActive),
    queryKey: QUERY_KEYS.adminLabs.list,
    apply: (old, { labId, isActive }) =>
      old?.map((lab) => (lab.labId === labId ? { ...lab, isActive } : lab)),
    onSuccess: (_data, { labId }) => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminLabs.detail(labId) });
    },
    invalidate: [CURRICULUM_ADMIN_ROOT],
    errorMessage: false,
  });
}

/**
 * Deletes a lab; optimistic on the list. 409 `LAB_IN_USE` / `LAB_HAS_LEARNER_DATA`
 * roll back; errors are left to `DeleteEntityDialog` (no toast here).
 */
export function useDeleteLab() {
  const queryClient = useQueryClient();
  return useOptimisticMutation<number, void, AdminLabDto[]>({
    mutationFn: (labId) => adminLabsService.delete(labId),
    queryKey: QUERY_KEYS.adminLabs.list,
    apply: (old, labId) => old?.filter((lab) => lab.labId !== labId),
    onSuccess: (_data, labId) => {
      queryClient.removeQueries({ queryKey: QUERY_KEYS.adminLabs.detail(labId) });
    },
    invalidate: [CURRICULUM_ADMIN_ROOT],
    errorMessage: false,
  });
}

/** Duplicates a lab (inactive copy). */
export function useDuplicateLab() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (labId: number) => adminLabsService.duplicate(labId),
    onSuccess: (lab) => {
      queryClient.setQueryData<AdminLabDetailDto>(QUERY_KEYS.adminLabs.detail(lab.labId), lab);
      void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.adminLabs.list });
    },
  });
}

/** Fetches the export JSON for a download; not cached. */
export function useExportLab() {
  return useMutation({ mutationFn: (labId: number) => adminLabsService.exportLab(labId) });
}

/** Test run of one saved step in the admin's own environment. Not cached. */
export function useTestRun(labId: number) {
  return useMutation({
    mutationFn: (payload: TestRunPayload) => adminLabsService.testRun(labId, payload),
  });
}
