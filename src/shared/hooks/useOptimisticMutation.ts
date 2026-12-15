import {
  useMutation,
  useQueryClient,
  type QueryKey,
  type UseMutationResult,
} from '@tanstack/react-query';
import { toast } from '@/shared/components/Toast';
import type { ActionStatus } from './useStatusDisplay';

interface OptimisticContext<TCache> {
  previous: TCache | undefined;
}

export interface UseOptimisticMutationOptions<TVars, TData, TCache> {
  mutationFn: (vars: TVars) => Promise<TData>;
  /** Cache entry updated optimistically (and restored on failure). */
  queryKey: QueryKey;
  /** Returns the optimistic cache value; return `old` unchanged to skip. */
  apply: (old: TCache | undefined, vars: TVars) => TCache | undefined;
  /** Extra keys (prefixes) invalidated after the mutation settles. */
  invalidate?: QueryKey[];
  onSuccess?: (data: TData, vars: TVars) => void;
  /**
   * Success toast with an Undo button. `message` is the text ("Lab archived"); `undo` runs the
   * inverse request when pressed (the cache snapshot taken before the change is restored at
   * once, then everything is re-fetched). Omit for silent success.
   */
  undoable?: {
    message: string;
    undo: (vars: TVars, data: TData) => Promise<unknown> | void;
    label?: string;
  };
  /** Toast text on failure; defaults to the server message. Pass `false` to own the feedback. */
  errorMessage?: string | false;
  onError?: (error: unknown, vars: TVars) => void;
}

/**
 * Optimistic update with rollback: cancels in-flight reads of `queryKey`,
 * snapshots and applies the change, restores the snapshot and shows an error
 * toast on failure, then invalidates `queryKey` and `invalidate` either way. With `undoable`,
 * a success toast offers Undo.
 *
 * ```tsx
 * const archive = useOptimisticMutation({
 *   mutationFn: (id: number) => api.archive(id),
 *   queryKey: ['labs', page],
 *   apply: (old: Page | undefined, id) => old && { ...old, items: old.items.filter((i) => i.id !== id) },
 *   undoable: { message: 'Lab archived', undo: (id) => api.restore(id) },
 * });
 * <Button status={mutationStatus(archive)} statusLabels={{ loading: 'Archiving…', success: 'Archived' }}>Archive</Button>
 * ```
 */
export function useOptimisticMutation<TVars, TData = unknown, TCache = unknown>({
  mutationFn,
  queryKey,
  apply,
  invalidate = [],
  onSuccess,
  undoable,
  errorMessage,
  onError,
}: UseOptimisticMutationOptions<TVars, TData, TCache>): UseMutationResult<
  TData,
  unknown,
  TVars,
  OptimisticContext<TCache>
> {
  const queryClient = useQueryClient();

  return useMutation<TData, unknown, TVars, OptimisticContext<TCache>>({
    mutationFn,
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<TCache>(queryKey);
      queryClient.setQueryData<TCache | undefined>(queryKey, (old) => apply(old, vars));
      return { previous };
    },
    onError: (error, vars, context) => {
      if (context) queryClient.setQueryData<TCache | undefined>(queryKey, context.previous);
      if (errorMessage !== false) {
        if (errorMessage) toast.error(errorMessage);
        else toast.error(error);
      }
      onError?.(error, vars);
    },
    onSuccess: (data, vars, context) => {
      onSuccess?.(data, vars);
      if (!undoable) return;
      toast.success(undoable.message, {
        action: {
          label: undoable.label ?? 'Undo',
          onClick: () => {
            if (context) queryClient.setQueryData<TCache | undefined>(queryKey, context.previous);
            Promise.resolve(undoable.undo(vars, data))
              .catch((error) => toast.error(error))
              .finally(() => {
                void Promise.all(
                  [queryKey, ...invalidate].map((key) =>
                    queryClient.invalidateQueries({ queryKey: key }),
                  ),
                );
              });
          },
        },
      });
    },
    onSettled: async () => {
      await Promise.all(
        [queryKey, ...invalidate].map((key) => queryClient.invalidateQueries({ queryKey: key })),
      );
    },
  });
}

/**
 * Maps a TanStack mutation to the `ActionStatus` the shared controls understand
 * (`<Button status>`, `<IconButton status>`, `<Switch status>`, `<SaveStatus>`).
 * `success` / `error` clear themselves inside the control after 1.6s / 2.4s.
 */
export function mutationStatus(m: {
  isPending: boolean;
  isError: boolean;
  isSuccess: boolean;
}): ActionStatus {
  if (m.isPending) return 'loading';
  if (m.isError) return 'error';
  if (m.isSuccess) return 'success';
  return 'idle';
}
