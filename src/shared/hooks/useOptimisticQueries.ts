import {
  useMutation,
  useQueryClient,
  type QueryKey,
  type UseMutationResult,
} from '@tanstack/react-query';
import { toast } from '@/shared/components/Toast';

type Snapshot = Array<[QueryKey, unknown]>;

export interface UseOptimisticQueriesOptions<TVars, TData, TCache> {
  mutationFn: (vars: TVars) => Promise<TData>;
  /**
   * Key PREFIX: every cached query under it (all pages / filters of a list) is updated and, on
   * failure, restored. Use this when the cache entries carry params in their key.
   */
  queryKey: QueryKey;
  /** Optimistic value for one cached entry. Return `old` unchanged to skip it. */
  apply: (old: TCache, vars: TVars) => TCache;
  /** Extra key prefixes invalidated once the mutation settles. */
  invalidate?: QueryKey[];
  onSuccess?: (data: TData, vars: TVars) => void;
  /** Success toast with Undo: restores the snapshot at once, runs `undo`, then re-fetches. */
  undoable?: {
    message: string;
    undo: (vars: TVars, data: TData) => Promise<unknown> | void;
    label?: string;
  };
  /** Toast text on failure; defaults to the server message. `false` = the caller owns feedback. */
  errorMessage?: string | false;
  onError?: (error: unknown, vars: TVars) => void;
}

/**
 * Same contract as `useOptimisticMutation`, for lists cached per page / filter
 * (`['org','roster',id,'{"page":1}']`): the optimistic change is applied to every entry under the
 * prefix, so the visible page updates whatever its params are.
 */
export function useOptimisticQueries<TVars, TData = unknown, TCache = unknown>({
  mutationFn,
  queryKey,
  apply,
  invalidate = [],
  onSuccess,
  undoable,
  errorMessage,
  onError,
}: UseOptimisticQueriesOptions<TVars, TData, TCache>): UseMutationResult<
  TData,
  unknown,
  TVars,
  { snapshot: Snapshot }
> {
  const queryClient = useQueryClient();

  const restore = (snapshot: Snapshot | undefined) => {
    snapshot?.forEach(([key, data]) => queryClient.setQueryData(key, data));
  };
  const refresh = () =>
    Promise.all(
      [queryKey, ...invalidate].map((key) => queryClient.invalidateQueries({ queryKey: key })),
    );

  return useMutation<TData, unknown, TVars, { snapshot: Snapshot }>({
    mutationFn,
    onMutate: async (vars) => {
      await queryClient.cancelQueries({ queryKey });
      const snapshot = queryClient.getQueriesData({ queryKey }) as Snapshot;
      queryClient.setQueriesData({ queryKey }, (old: unknown) =>
        old === undefined ? old : apply(old as TCache, vars),
      );
      return { snapshot };
    },
    onError: (error, vars, context) => {
      restore(context?.snapshot);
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
            restore(context?.snapshot);
            Promise.resolve(undoable.undo(vars, data))
              .catch((error) => toast.error(error))
              .finally(() => void refresh());
          },
        },
      });
    },
    onSettled: async () => {
      await refresh();
    },
  });
}
