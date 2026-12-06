import { useState, type ReactNode } from 'react';
import {
  BlockSkeleton,
  Button,
  Callout,
  ConfirmDialog,
  ErrorState,
  InlineAlert,
  NotionPage,
  NotionTitle,
  PropertyList,
  toast,
  type PropertyItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import {
  useCancelSubscription,
  useCurrentSubscription,
  useOrders,
  usePlans,
} from '../hooks/useBilling';
import { usePortalLauncher } from '../hooks/usePortalLauncher';
import { BillingSections, type BillingSection } from './BillingSections';
import { OrderHistoryTable } from './OrderHistoryTable';
import { PaymentMethodsTable } from './PaymentMethodsTable';
import { failureMessage, formatDate, formatMonthlyPrice, PLAN_LABELS } from './billingFormat';

const HISTORY_PAGE_SIZE = 10;

const SECTION_ITEMS = [
  { id: 'plan', label: 'Plan', icon: 'card' },
  { id: 'payment-methods', label: 'Payment methods', icon: 'payments' },
  { id: 'history', label: 'Order history', icon: 'list' },
] as const;

export interface LearnerBillingProps {
  section: BillingSection;
  onSectionChange: (next: BillingSection) => void;
  notice?: ReactNode;
}

/** Individual learner: own plan, payment methods and order history. */
export function LearnerBilling({ section, onSectionChange, notice }: LearnerBillingProps) {
  const [historyPage, setHistoryPage] = useState(1);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const current = useCurrentSubscription();
  const catalog = usePlans();
  const orders = useOrders(historyPage, HISTORY_PAGE_SIZE, { enabled: section === 'history' });
  const cancel = useCancelSubscription();
  const portal = usePortalLauncher();

  const subscription = current.data?.subscription ?? null;
  // A learner who also belongs to an organization can inherit its plan: that one is not theirs to manage.
  const orgProvided = subscription?.organizationId != null;
  const ownSubscription = subscription && !orgProvided ? subscription : null;
  const planType = current.data?.planType ?? 'free';
  const tier = catalog.data?.plans.find((plan) => plan.planType === planType);
  const ending = ownSubscription
    ? ownSubscription.cancelledAt !== null || !ownSubscription.autoRenew
    : false;

  const actions = ownSubscription ? (
    <>
      <Button variant="secondary" size="sm" onClick={portal.open} {...portal.buttonProps}>
        Manage in Stripe
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => setConfirmingCancel(true)}
        disabled={ending || cancel.isPending}
      >
        Cancel plan
      </Button>
    </>
  ) : current.data && !orgProvided ? (
    <Button size="sm" href={ROUTES.PRICING} iconName="arrow-right">
      Upgrade
    </Button>
  ) : null;

  const planItems: PropertyItem[] = subscription
    ? [
        { label: 'Plan', icon: 'card', value: tier?.displayName ?? subscription.planName },
        ...(tier && !orgProvided
          ? [
              {
                label: 'Price',
                icon: 'payments' as const,
                value: formatMonthlyPrice(tier.monthlyPriceUsd),
              },
            ]
          : []),
        {
          label: 'Status',
          icon: 'check-circle',
          value: orgProvided
            ? 'Provided by your organization'
            : ending
              ? `Cancels on ${formatDate(subscription.endDate)}`
              : 'Active',
        },
        {
          label: ending || orgProvided ? 'Access until' : 'Renews on',
          icon: 'calendar',
          value: formatDate(subscription.endDate),
        },
        { label: 'Started', icon: 'history', value: formatDate(subscription.startDate) },
      ]
    : [{ label: 'Plan', icon: 'card', value: PLAN_LABELS.free }];

  const planPanel = current.isLoading ? (
    <BlockSkeleton rows={4} />
  ) : current.isError ? (
    <ErrorState
      compact
      title="Could not load your plan"
      error={current.error}
      onRetry={() => void current.refetch()}
      retrying={current.isRefetching}
    />
  ) : (
    <>
      <PropertyList items={planItems} />
      {portal.error ? <InlineAlert tone="error">{portal.error}</InlineAlert> : null}
      {cancel.isSuccess ? (
        <InlineAlert tone="success">
          Cancellation requested. Access continues until {formatDate(ownSubscription?.endDate)}.
        </InlineAlert>
      ) : null}
      {subscription ? (
        <Callout
          icon="sparkles"
          title="Compare plans"
          action={
            <Button variant="ghost" size="sm" href={ROUTES.PRICING}>
              See plans
            </Button>
          }
        >
          See what each plan includes before you change yours.
        </Callout>
      ) : (
        <Callout
          icon="sparkles"
          title="You are on the Free plan"
          action={
            <Button variant="secondary" size="sm" href={ROUTES.PRICING}>
              See plans
            </Button>
          }
        >
          Premium unlocks premium labs, courses and the AI mentor.
        </Callout>
      )}
    </>
  );

  return (
    <NotionPage>
      <NotionTitle icon="card" title="Billing" actions={actions} />
      {notice}

      <BillingSections
        items={SECTION_ITEMS}
        value={section}
        onChange={onSectionChange}
        panels={{
          plan: planPanel,
          'payment-methods': <PaymentMethodsTable />,
          history: (
            <OrderHistoryTable
              label="Orders"
              scope="own"
              data={
                orders.data
                  ? {
                      items: orders.data.items,
                      total: orders.data.total,
                      page: orders.data.page,
                      pageSize: orders.data.limit,
                    }
                  : undefined
              }
              loading={orders.isLoading}
              busy={orders.isPlaceholderData}
              error={orders.isError ? orders.error : undefined}
              onRetry={() => void orders.refetch()}
              retrying={orders.isRefetching}
              onPageChange={setHistoryPage}
              emptyTitle="No orders yet"
              emptyMessage="Orders and invoices appear here after your first purchase."
            />
          ),
        }}
      />

      <ConfirmDialog
        open={confirmingCancel}
        tone="danger"
        title="Cancel your subscription?"
        message="Your plan will stop renewing at the end of the current period."
        consequence={`You keep access until ${formatDate(ownSubscription?.endDate)}. No further renewal charges are made after that date.`}
        confirmLabel="Cancel plan"
        statusLabels={{ loading: 'Cancelling…', success: 'Cancelled', error: "Couldn't cancel" }}
        onCancel={() => setConfirmingCancel(false)}
        onConfirm={() =>
          ownSubscription
            ? cancel.mutateAsync(ownSubscription.subscriptionId).then(() => {
                setConfirmingCancel(false);
              })
            : undefined
        }
        onError={(err) =>
          toast.error(
            failureMessage(
              'Your plan was not cancelled',
              err,
              'Try the cancellation again, or use Manage in Stripe.',
            ),
          )
        }
      />
    </NotionPage>
  );
}
