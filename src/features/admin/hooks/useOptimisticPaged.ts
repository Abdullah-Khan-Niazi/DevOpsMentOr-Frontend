import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { toast } from '@/shared/components/Toast';

type Snapshot = [QueryKey, unknown][];

export interface UseOptimisticPagedOptions<TVars, TData, TCache> {
  mutationFn: (vars: TVars) => Promise<TData>;
  /** Key PREFIX of every page/filter variant of the list (the table renders one of them). */
  queryKey: QueryKey;
  /** Returns the optimistic value of ONE cached page; return `old` unchanged to skip it. */
  apply: (old: TCache, vars: TVars) => TCache;
  invalidate?: QueryKey[];
  /** Success toast with an Undo button that runs the inverse request; return null for no toast. */
  undoable?: (
    vars: TVars,
    data: TData,
  ) => { message: string; undo: () => Promise<unknown> | void } | null;
  errorMessage?: string | false;
  onSuccess?: (data: TData, vars: TVars) => void;
  onError?: (error: unknown, vars: TVars) => void;
}

/**
 * `useOptimisticMutation` for paged / filtered lists: the cache is keyed per page + filter, so the
 * change is applied to every cached variant under the `queryKey` prefix and each one is restored on
 * failure (with an error toast). Everything under the prefix is re-fetched when it settles.
 */
export function useOptimisticPaged<TVars, TData = unknown, TCache = unknown>({
  mutationFn,
  queryKey,
  apply,
  invalidate = [],
  undoable,
  errorMessage,
  onSuccess,
  onError,
}: UseOptimisticPagedOptions<TVars, TData, TCache>) {
  const queryClient = useQueryClient();
  const refetch = (): Promise<unknown> =>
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
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data));
      if (errorMessage !== false) toast.error(errorMessage ?? error);
      onError?.(error, vars);
    },
    onSuccess: (data, vars, context) => {
      onSuccess?.(data, vars);
      const undo = undoable?.(vars, data);
      if (!undo) return;
      toast.success(undo.message, {
        action: {
          label: 'Undo',
          onClick: () => {
            context?.snapshot.forEach(([key, snap]) => queryClient.setQueryData(key, snap));
            Promise.resolve(undo.undo())
              .catch((error) => toast.error(error))
              .finally(() => void refetch());
          },
        },
      });
    },
    onSettled: () => refetch(),
  });
}
