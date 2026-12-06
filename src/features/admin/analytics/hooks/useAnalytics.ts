import { useQuery } from '@tanstack/react-query';
import { QUERY_KEYS } from '@/shared/constants';
import { adminAnalyticsService } from '../services';
import type { ObservabilityRange } from '../types';

export function useAnalyticsOverview() {
  return useQuery({
    queryKey: QUERY_KEYS.adminAnalytics.overview,
    queryFn: () => adminAnalyticsService.getOverview(),
    retry: false,
  });
}

export function useActivityTrend(days = 14) {
  return useQuery({
    queryKey: QUERY_KEYS.adminAnalytics.activity(days),
    queryFn: () => adminAnalyticsService.getActivityTrend(days),
    retry: false,
  });
}

export function useDetailedAnalytics() {
  return useQuery({
    queryKey: QUERY_KEYS.adminAnalytics.detailed,
    queryFn: () => adminAnalyticsService.getDetailedAnalytics(),
    retry: false,
  });
}

/** Observability metrics; polls every 30 s while the page is open. */
export function useObservability(range: ObservabilityRange = '24h') {
  return useQuery({
    queryKey: QUERY_KEYS.adminAnalytics.observability(range),
    queryFn: () => adminAnalyticsService.getObservability(range),
    refetchInterval: 30_000,
    retry: false,
  });
}
