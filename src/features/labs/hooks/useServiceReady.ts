import { useQueries, useQuery } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { labsService } from '../services';

/** Delay between readiness probes while a lab web service is not listening yet. */
export const SERVICE_READY_POLL_MS = 3_000;

/**
 * An image declares ports a learner *may* expose (an Ansible "App" :3000, a k8s "Ingress" :80), but
 * nothing listens there until a service is started in the container. This asks the server whether
 * the port really accepts connections, so a proxy 502 is never mistaken for a working service.
 */
function readyQuery(
  instanceId: number | null,
  port: number,
  enabled: boolean,
  pollMs: number | false,
) {
  return {
    queryKey: [...QUERY_KEYS.labs.all, 'instances', instanceId, 'services', port, 'ready'] as const,
    queryFn: () => labsService.getServiceReady(instanceId as number, port),
    enabled: enabled && instanceId !== null,
    retry: false,
    // A failed probe (runtime hiccup) counts as "not ready yet" and is retried on the interval.
    refetchInterval: (query: { state: { data: boolean | undefined } }) =>
      query.state.data === true ? false : pollMs,
  } as const;
}

/** Readiness of one service port. Polls every `pollMs` until ready; `false` stops polling. */
export function useServiceReady(
  instanceId: number | null,
  port: number,
  options: { enabled?: boolean; pollMs?: number | false } = {},
) {
  const { enabled = true, pollMs = SERVICE_READY_POLL_MS } = options;
  const query = useQuery(readyQuery(instanceId, port, enabled, pollMs));
  return {
    ready: query.data === true,
    refetch: query.refetch,
  };
}

/** The subset of `ports` that are listening now. A port seen ready stays in the set. */
export function useReadyServicePorts(
  instanceId: number | null,
  ports: readonly number[],
  enabled: boolean,
): ReadonlySet<number> {
  return useQueries({
    queries: ports.map((port) => readyQuery(instanceId, port, enabled, SERVICE_READY_POLL_MS)),
    combine: (results) => new Set(ports.filter((_port, index) => results[index]?.data === true)),
  });
}
