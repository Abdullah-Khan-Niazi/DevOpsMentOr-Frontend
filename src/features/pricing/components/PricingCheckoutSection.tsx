import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Button,
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingState,
  TabSwitcher,
  type ButtonStatus,
  type TabSwitcherItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { usePaymentMethods } from '@/features/billing';
import type { CouponValidation } from '@/features/billing';
import { PlanCard } from './PlanCard';
import { CouponInput } from './CouponInput';
import { CheckoutSummary } from './CheckoutSummary';
import { StripeElementsWrapper } from './StripeElementsWrapper';
import { useCreateCheckout, usePricingPlans } from '../hooks/useCheckout';
import { planShortName, type BillingCycle, type CheckoutPreset, type PlanTier } from '../types';
import './pricing-checkout.css';

const CYCLE_ITEMS: ReadonlyArray<TabSwitcherItem<BillingCycle>> = [
  { id: 'monthly', label: 'Monthly', icon: 'calendar' },
  { id: 'annual', label: 'Annual', icon: 'calendar' },
];

type PaidPlanTier = PlanTier & { planType: Exclude<PlanTier['planType'], 'free'> };

/** Turns a thrown error into a message that says what failed and what to do next. */
function describeCheckoutError(error: unknown, fallback: string): string {
  const reason = error instanceof Error && error.message ? error.message : null;
  if (!reason) {
    return `${fallback} Check your payment details and try again.`;
  }
  return `${reason.replace(/\.$/, '')}. Check your payment details and try again.`;
}

function NoPaidPlans() {
  return (
    <EmptyState
      icon="rocket"
      title="No paid plans yet"
      message="Only the free plan is available right now. Paid plans will appear here when they launch."
    />
  );
}

function CheckoutForm({
  stripeAvailable,
  preset,
}: {
  stripeAvailable: boolean;
  preset: CheckoutPreset | null;
}) {
  const [plan, setPlan] = useState<PaidPlanTier | null>(null);
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [coupon, setCoupon] = useState<CouponValidation | null>(null);
  const [couponCode, setCouponCode] = useState<string | null>(null);
  const [payWithNewCard, setPayWithNewCard] = useState(false);
  const [savedMethodId, setSavedMethodId] = useState<number | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [submitStatus, setSubmitStatus] = useState<ButtonStatus>('idle');
  const create = useCreateCheckout();
  const navigate = useNavigate();
  const stripe = useStripe();
  const elements = useElements();
  const { data: catalog } = usePricingPlans();
  const { data: methods } = usePaymentMethods();

  const paidPlans = (catalog?.plans ?? []).filter((p): p is PaidPlanTier => p.planType !== 'free');

  // A plan card on the page above hands over its plan and cycle, so "Choose Student" lands on Student.
  const [appliedPreset, setAppliedPreset] = useState<CheckoutPreset | null>(null);
  if (preset !== appliedPreset) {
    setAppliedPreset(preset);
    const match = preset ? paidPlans.find((p) => p.planType === preset.planType) : undefined;
    if (preset && match) {
      setPlan(match);
      setCycle(preset.billingCycle);
    }
  }

  const selectedPlan = plan ?? paidPlans[0] ?? null;
  const activeMethods = (methods ?? []).filter((pm) => pm.isActive);
  const defaultMethod = activeMethods.find((pm) => pm.isDefault) ?? activeMethods[0] ?? null;
  const selectedSavedId = savedMethodId ?? defaultMethod?.paymentMethodId ?? null;

  const finish = (orderNumber: string, planName: string): void => {
    setSubmitStatus('success');
    navigate(ROUTES.BILLING, { state: { paidOrder: { orderNumber, planName } } });
  };

  const fail = (message: string): void => {
    setSubmitStatus('error');
    setPaymentError(message);
  };

  const submit = async (): Promise<void> => {
    if (create.isPending || !selectedPlan) {
      return;
    }
    setPaymentError(null);
    // With no saved methods the card form is the only way to pay, so it is the implicit choice.
    const useNewCard = payWithNewCard || !selectedSavedId;
    // Paying with a new card needs the card form: fail before an order is created that could never be paid.
    if (useNewCard && (!stripe || !elements)) {
      fail('Card payments are unavailable right now. Choose a saved card, or try again later.');
      return;
    }
    setSubmitStatus('loading');

    try {
      if (!useNewCard && selectedSavedId) {
        const result = await create.mutateAsync({
          planType: selectedPlan.planType,
          billingCycle: cycle,
          paymentMethodId: selectedSavedId,
          couponCode: couponCode ?? undefined,
        });
        finish(result.orderNumber, selectedPlan.displayName);
        return;
      }

      const result = await create.mutateAsync({
        planType: selectedPlan.planType,
        billingCycle: cycle,
        couponCode: couponCode ?? undefined,
      });
      if (!result.clientSecret) {
        finish(result.orderNumber, selectedPlan.displayName);
        return;
      }
      if (!stripe || !elements) {
        fail('Card payments are unavailable right now. Choose a saved card, or try again later.');
        return;
      }
      const outcome = await stripe.confirmPayment({
        elements,
        clientSecret: result.clientSecret,
        redirect: 'if_required',
      });
      if (outcome.error) {
        fail(describeCheckoutError(outcome.error, 'The payment was declined.'));
        return;
      }
      finish(result.orderNumber, selectedPlan.displayName);
    } catch (error) {
      fail(describeCheckoutError(error, 'Checkout could not be completed.'));
    }
  };

  if (!selectedPlan) {
    return <NoPaidPlans />;
  }

  return (
    <div className="pricing-checkout__body">
      <section className="pricing-checkout__section">
        <h3 className="pricing-checkout__section-title">Choose your plan</h3>
        <div className="pricing-checkout__plans enter-stagger">
          {paidPlans.map((paidPlan) => (
            <PlanCard
              key={paidPlan.planType}
              plan={paidPlan}
              billingCycle={cycle}
              selected={selectedPlan.planType === paidPlan.planType}
              onSelect={() => setPlan(paidPlan)}
            />
          ))}
        </div>
      </section>

      <section className="pricing-checkout__section">
        <h3 className="pricing-checkout__section-title">Billing cycle</h3>
        <TabSwitcher
          items={CYCLE_ITEMS}
          value={cycle}
          onChange={setCycle}
          ariaLabel="Billing cycle"
          size="md"
        />
      </section>

      <section className="pricing-checkout__section">
        <h3 className="pricing-checkout__section-title">Promo code</h3>
        <CouponInput
          planType={selectedPlan.planType}
          billingCycle={cycle}
          onValidated={(validation, code) => {
            setCoupon(validation);
            setCouponCode(validation ? code : null);
          }}
        />
      </section>

      <section className="pricing-checkout__section">
        <h3 className="pricing-checkout__section-title">Payment</h3>
        {activeMethods.length > 0 ? (
          <div className="pricing-checkout__methods">
            {activeMethods.map((method) => (
              <button
                key={method.paymentMethodId}
                type="button"
                className="pricing-checkout__method state-layer"
                aria-pressed={!payWithNewCard && selectedSavedId === method.paymentMethodId}
                onClick={() => {
                  setPayWithNewCard(false);
                  setSavedMethodId(method.paymentMethodId);
                }}
              >
                {method.methodType === 'paypal'
                  ? (method.paypalEmail ?? 'PayPal')
                  : `${method.cardBrand ?? 'Card'} •••• ${method.last4Digits ?? '····'}`}
                {method.isDefault ? ' (default)' : ''}
              </button>
            ))}
            <button
              type="button"
              className="pricing-checkout__method state-layer"
              aria-pressed={payWithNewCard}
              onClick={() => setPayWithNewCard(true)}
            >
              New card
            </button>
          </div>
        ) : null}

        {payWithNewCard || activeMethods.length === 0 ? (
          <div className="pricing-checkout__card-form">
            {stripeAvailable ? (
              <PaymentElement />
            ) : (
              <p className="pricing-checkout__hint">
                Card payments are unavailable right now. Try again later.
              </p>
            )}
          </div>
        ) : null}

        {paymentError ? (
          <InlineAlert tone="error" title="Payment not completed">
            {paymentError}
          </InlineAlert>
        ) : null}
      </section>

      <CheckoutSummary plan={selectedPlan} billingCycle={cycle} coupon={coupon} />

      <div className="pricing-checkout__submit">
        <Button
          size="lg"
          status={submitStatus}
          statusLabels={{
            loading: 'Processing payment…',
            success: 'Subscribed',
            error: 'Payment failed',
          }}
          onStatusSettled={() => setSubmitStatus('idle')}
          onClick={() => void submit()}
        >
          Subscribe to {planShortName(selectedPlan)}
        </Button>
      </div>
    </div>
  );
}

/**
 * SCR-F9-01: Pricing & Checkout. Plan cards are always visible; clicking
 * Subscribe while unauthenticated redirects to login with a return path,
 * then the full checkout (coupon, summary, Stripe Elements) renders once
 * authenticated.
 */
export function PricingCheckoutSection({ preset = null }: { preset?: CheckoutPreset | null }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const { data: catalog, isLoading, isError, refetch } = usePricingPlans();

  if (isLoading) {
    return <LoadingState stages={['Loading subscription plans', 'Fetching current prices']} />;
  }
  if (isError || !catalog) {
    return (
      <ErrorState
        title="Plans unavailable"
        message="We couldn't load the subscription plans. Check your connection and try again."
        onRetry={() => void refetch()}
        retryLabel="Reload plans"
      />
    );
  }

  if (!isAuthenticated) {
    const plans = catalog.plans.filter((p) => p.planType !== 'free');
    if (plans.length === 0) {
      return <NoPaidPlans />;
    }
    return (
      <div className="pricing-checkout__body">
        <section className="pricing-checkout__section">
          <h3 className="pricing-checkout__section-title">Choose your plan</h3>
          <div className="pricing-checkout__plans enter-stagger">
            {plans.map((paidPlan) => (
              <div key={paidPlan.planType} className="pricing-checkout__anonymous-card">
                <PlanCard plan={paidPlan} billingCycle="monthly" selected={false} />
                <Button
                  href={`${ROUTES.LOGIN}?redirect=${encodeURIComponent(ROUTES.PRICING)}`}
                  className="pricing-checkout__subscribe-link"
                >
                  Subscribe to {planShortName(paidPlan)}
                </Button>
              </div>
            ))}
          </div>
        </section>
      </div>
    );
  }

  return (
    <StripeElementsWrapper>
      {(stripe) => <CheckoutForm stripeAvailable={stripe !== null} preset={preset} />}
    </StripeElementsWrapper>
  );
}

export default PricingCheckoutSection;
