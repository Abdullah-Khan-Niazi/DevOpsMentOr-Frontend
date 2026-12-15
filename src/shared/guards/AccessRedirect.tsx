import { useEffect } from 'react';
import { Navigate } from 'react-router-dom';
import { toast } from '@/shared/components/Toast';

/**
 * Sends a signed-in user who opened an area they hold no role for to their own home, with a
 * short notice. The toast fires from an effect (never during render) and carries an id, so
 * StrictMode and repeated redirects show it once.
 */
export function AccessRedirect({ to }: { to: string }) {
  useEffect(() => {
    toast.info('You do not have access to that area', { id: 'no-area-access' });
  }, []);
  return <Navigate to={to} replace />;
}
