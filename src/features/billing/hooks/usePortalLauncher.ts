import { useState } from 'react';
import type { ButtonStatus } from '@/shared/components';
import { safeHttpUrl } from '@/shared/utils';
import { failureMessage } from '../components/billingFormat';
import { usePortalSession } from './useBilling';

/** Opens the Stripe Customer Portal (BIL-14) in a new tab with button status + error text. */
export function usePortalLauncher() {
  const [status, setStatus] = useState<ButtonStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const portal = usePortalSession();

  const open = (): void => {
    setError(null);
    setStatus('loading');
    portal.mutate(undefined, {
      onSuccess: (session) => {
        const url = safeHttpUrl(session.url);
        if (url) {
          setStatus('success');
          window.open(url, '_blank', 'noopener,noreferrer');
        } else {
          setStatus('error');
          setError('Stripe returned an invalid link. Try again in a moment.');
        }
      },
      onError: (err) => {
        setStatus('error');
        setError(
          failureMessage(
            'Stripe billing could not be opened',
            err,
            'Try again, or contact support if it keeps failing.',
          ),
        );
      },
    });
  };

  return {
    open,
    error,
    buttonProps: {
      status,
      statusLabels: { loading: 'Opening Stripe…', success: 'Opened', error: "Couldn't open" },
      onStatusSettled: () => setStatus('idle'),
    },
  };
}
