import { Navigate } from 'react-router-dom';
import { ROUTES } from '@/shared/constants';

/** Legacy route: payment methods are a section of the billing page now. */
export function PaymentMethodsPage() {
  return <Navigate replace to={`${ROUTES.BILLING}?section=payment-methods`} />;
}

export default PaymentMethodsPage;
