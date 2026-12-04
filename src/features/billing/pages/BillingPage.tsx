import { useLocation } from 'react-router-dom';
import { Button, EmptyState, ErrorState, InlineAlert, PageHeader } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { CurrentPlanCard } from '../components/CurrentPlanCard';
import { PaymentMethodCard } from '../components/PaymentMethodCard';
import { useCurrentSubscription, usePaymentMethods } from '../hooks/useBilling';
import { BillingSkeleton } from './BillingSkeleton';
import './billing.css';

interface PaidOrderState {
  paidOrder?: { orderNumber: string; planName: string };
}

/** SCR-F9-02: billing hub - current plan, saved payment methods, history link. */
export function BillingPage() {
  const location = useLocation();
  const paidOrder = (location.state as PaidOrderState | null)?.paidOrder ?? null;
  const {
    data: paymentMethods,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = usePaymentMethods();
  const subscription = useCurrentSubscription();
  const activeMethods = (paymentMethods ?? []).filter((pm) => pm.isActive);

  if (isLoading || subscription.isLoading) return <BillingSkeleton />;

  return (
    <div className="billing-page">
      <PageHeader
        title="Billing"
        actions={
          <Button variant="secondary" size="sm" href={ROUTES.BILLING_HISTORY}>
            Order history
          </Button>
        }
      />

      {paidOrder ? (
        <InlineAlert tone="success" title="Payment received">
          Order {paidOrder.orderNumber} is paid. {paidOrder.planName} is now active on your account.
        </InlineAlert>
      ) : null}

      <section className="billing-page__section">
        <CurrentPlanCard />
      </section>

      <section className="billing-page__section">
        <div className="billing-page__section-heading">
          <h2 className="billing-page__section-title">Payment methods</h2>
          <Button variant="secondary" size="sm" href={ROUTES.BILLING_PAYMENT_METHODS}>
            Manage
          </Button>
        </div>
        {isError ? (
          <ErrorState
            title="Could not load payment methods"
            error={error}
            onRetry={() => void refetch()}
            retrying={isRefetching}
            compact
          />
        ) : null}
        {!isError && activeMethods.length === 0 ? (
          <EmptyState title="No payment methods saved yet" icon="card" className="py-6" />
        ) : null}
        <div className="billing-page__methods enter-stagger">
          {activeMethods.slice(0, 3).map((method) => (
            <PaymentMethodCard key={method.paymentMethodId} method={method} />
          ))}
        </div>
      </section>
    </div>
  );
}

export default BillingPage;
