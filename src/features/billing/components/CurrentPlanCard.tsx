import { useState } from 'react';
import {
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Icon,
  InlineAlert,
  Skeleton,
  type ButtonStatus,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useCountUp } from '@/shared/hooks';
import {
  useCancelSubscription,
  useCurrentSubscription,
  usePlans,
  usePortalSession,
} from '../hooks/useBilling';
import './current-plan.css';
import { safeHttpUrl } from '@/shared/utils';

function formatDate(iso: string | null | undefined): string {
  if (!iso) {
    return '-';
  }
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatPrice(usd: number, cycle: 'monthly' | 'annual'): string {
  if (usd === 0) {
    return 'Free';
  }
  const price = `$${usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return cycle === 'monthly' ? `${price} / month` : `${price} / year`;
}

/** SCR-F9-02: current plan card with renewal date, cancel dialog and portal. */
export function CurrentPlanCard() {
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const [portalStatus, setPortalStatus] = useState<ButtonStatus>('idle');
  const [portalError, setPortalError] = useState<string | null>(null);
  const {
    data: current,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useCurrentSubscription();
  const { data: catalog } = usePlans();
  const cancelMutation = useCancelSubscription();
  const portalMutation = usePortalSession();

  const subscription = current?.subscription ?? null;
  const plan = catalog?.plans.find((p) => p.planType === current?.planType);
  const shownMonthly = useCountUp(plan ? plan.monthlyPriceUsd : null);

  if (isLoading) {
    return (
      <Card className="current-plan" aria-hidden="true">
        <Skeleton className="h-5 w-32 rounded-sm" />
        <Skeleton className="h-4 w-24 rounded-xs" />
        <Skeleton className="h-16 w-full rounded-sm" />
      </Card>
    );
  }

  const price = plan ? formatPrice(shownMonthly ?? plan.monthlyPriceUsd, 'monthly') : null;
  const status = subscription
    ? subscription.isActive
      ? {
          text: `Plan active until ${formatDate(subscription.endDate)}`,
          tone: 'active',
          icon: 'check-circle' as const,
        }
      : subscription.cancelledAt
        ? {
            text: `Cancels on ${formatDate(subscription.endDate)}`,
            tone: 'cancelling',
            icon: 'pending' as const,
          }
        : { text: 'Plan inactive', tone: 'inactive', icon: 'block' as const }
    : { text: 'No active plan', tone: 'inactive', icon: 'block' as const };

  const openPortal = (): void => {
    setPortalError(null);
    setPortalStatus('loading');
    portalMutation.mutate(undefined, {
      onSuccess: (session) => {
        const url = safeHttpUrl(session.url);
        if (url) {
          setPortalStatus('success');
          window.open(url, '_blank', 'noopener,noreferrer');
        } else {
          setPortalStatus('error');
          setPortalError('Stripe returned an invalid link. Try again in a moment.');
        }
      },
      onError: (err) => {
        setPortalStatus('error');
        setPortalError(
          `Stripe billing could not be opened${err instanceof Error && err.message ? `: ${err.message.replace(/\.$/, '')}` : ''}. Try again, or contact support if it keeps failing.`,
        );
      },
    });
  };

  return (
    <Card className="current-plan">
      <div className="current-plan__header">
        <div>
          <h3 className="current-plan__name">{plan?.displayName ?? 'Free'}</h3>
          <p className="current-plan__price">{price ?? 'Free'}</p>
        </div>
        <div className="current-plan__status" data-tone={status.tone}>
          <Icon name={status.icon} size={16} />
          {status.text}
        </div>
      </div>

      <dl className="current-plan__facts">
        <div>
          <dt>Renews on</dt>
          <dd>{formatDate(subscription?.endDate)}</dd>
        </div>
        <div>
          <dt>Started</dt>
          <dd>{formatDate(subscription?.startDate)}</dd>
        </div>
        <div>
          <dt>Billing plan</dt>
          <dd>{subscription?.planName ?? 'Free tier'}</dd>
        </div>
      </dl>

      {isError ? (
        <ErrorState
          title="Could not load your plan"
          error={error}
          onRetry={() => void refetch()}
          retrying={isRefetching}
          compact
        />
      ) : null}

      <div className="current-plan__actions">
        {subscription ? (
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={openPortal}
              status={portalStatus}
              statusLabels={{
                loading: 'Opening Stripe…',
                success: 'Opened',
                error: "Couldn't open",
              }}
              onStatusSettled={() => setPortalStatus('idle')}
            >
              Manage in Stripe
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setConfirmingCancel(true)}
              disabled={!subscription.isActive || cancelMutation.isPending}
            >
              Cancel plan
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" href={ROUTES.PRICING}>
              Upgrade to Premium
            </Button>
            <Button variant="ghost" size="sm" href={ROUTES.PRICING}>
              See plans
            </Button>
          </>
        )}
      </div>

      {portalError ? <InlineAlert tone="error">{portalError}</InlineAlert> : null}

      <ConfirmDialog
        open={confirmingCancel}
        tone="danger"
        title="Cancel your subscription?"
        message="Your plan will stop renewing at the end of the current period."
        consequence={`You keep access until ${formatDate(subscription?.endDate)}. No further renewal charges are made after that date.`}
        confirmLabel="Cancel plan"
        statusLabels={{ loading: 'Cancelling…', success: 'Cancelled', error: "Couldn't cancel" }}
        onCancel={() => setConfirmingCancel(false)}
        onConfirm={() => {
          if (subscription) {
            return cancelMutation.mutateAsync(subscription.subscriptionId).then(() => {
              setConfirmingCancel(false);
            });
          }
          return undefined;
        }}
      />

      {cancelMutation.isError ? (
        <InlineAlert tone="error" title="Your plan was not cancelled">
          {cancelMutation.error instanceof Error && cancelMutation.error.message
            ? `${cancelMutation.error.message.replace(/\.$/, '')}. Try the cancellation again, or use Manage in Stripe.`
            : 'Try the cancellation again, or use Manage in Stripe.'}
        </InlineAlert>
      ) : null}
      {cancelMutation.isSuccess ? (
        <InlineAlert tone="success">
          Cancellation requested. Access continues until {formatDate(subscription?.endDate)}.
        </InlineAlert>
      ) : null}
    </Card>
  );
}

export default CurrentPlanCard;
