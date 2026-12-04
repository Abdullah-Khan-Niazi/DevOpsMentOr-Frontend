import { PageBanner } from '@/shared/components/PageBanner';
import { useOnlineStatus } from '@/shared/hooks/useOnlineStatus';

/** Bar shown under the top bar while the browser is offline. A `PageBanner` with the neutral tone. */
export function OfflineBanner() {
  const online = useOnlineStatus();
  return (
    <PageBanner open={!online} tone="neutral" icon="offline">
      You are offline. Changes will not be saved until you reconnect.
    </PageBanner>
  );
}
