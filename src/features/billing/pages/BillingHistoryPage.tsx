import { Navigate } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';

/** Legacy route: order history is a section of the billing page now. */
export function BillingHistoryPage() {
  return <Navigate replace to={`${ROUTES.BILLING}?section=history`} />;
}

export default BillingHistoryPage;
