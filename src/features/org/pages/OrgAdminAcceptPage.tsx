import { Navigate, useSearchParams } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';

/**
 * Legacy landing for organization-admin invitation emails. Every invitation now opens the
 * shared enrollment page, which explains the offer and lets a new person register with the
 * invited address first. Links already sitting in inboxes keep working through this redirect.
 */
export default function OrgAdminAcceptPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';
  const target = token
    ? `${ROUTES.ENROLL_ACCEPT}?token=${encodeURIComponent(token)}`
    : ROUTES.ENROLL_ACCEPT;
  return <Navigate to={target} replace />;
}
