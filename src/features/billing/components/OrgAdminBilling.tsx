import { useState, type ReactNode } from 'react';
import {
  BlockSkeleton,
  Button,
  Callout,
  ErrorState,
  InlineAlert,
  NotionPage,
  NotionTitle,
  PropertyList,
  StatBlocks,
  type PropertyItem,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useOrgBillingOverview } from '../hooks/useBilling';
import { usePortalLauncher } from '../hooks/usePortalLauncher';
import type { OrgBillingOverview } from '../types';
import { BillingSections, type BillingSection } from './BillingSections';
import { OrderHistoryTable } from './OrderHistoryTable';
import { formatDisplayName, pluralize } from '@/shared/utils';
import { formatDate, PLAN_LABELS } from './billingFormat';

const INVOICES_PAGE_SIZE = 10;
const SEAT_WARNING_PERCENT = 90;

const SECTION_ITEMS = [
  { id: 'plan', label: 'Plan & seats', icon: 'card' },
  { id: 'payment-methods', label: 'Payment', icon: 'payments' },
  { id: 'history', label: 'Invoices', icon: 'list' },
] as const;

/** How the org plan is changed: the Stripe portal when it applies, otherwise a contact path. */
function ManageBillingCallout({
  overview,
  onOpenPortal,
  portalButtonProps,
}: {
  overview: OrgBillingOverview;
  onOpenPortal: () => void;
  portalButtonProps: ReturnType<typeof usePortalLauncher>['buttonProps'];
}) {
  if (overview.portalAvailable) {
    return (
      <Callout
        icon="external-link"
        title="Manage billing in Stripe"
        action={
          <Button variant="secondary" size="sm" onClick={onOpenPortal} {...portalButtonProps}>
            Manage in Stripe
          </Button>
        }
      >
        Update the payment method, download Stripe receipts or change the plan.
      </Callout>
    );
  }
  return (
    <Callout
      icon="email"
      title="Changing the plan or seats"
      action={
        <Button variant="ghost" size="sm" href={ROUTES.CONTACT}>
          Contact us
        </Button>
      }
    >
      {overview.organization.billingEmail
        ? `This plan is billed outside self-service. Contact us to change the plan, seats or payment method. Billing emails go to ${overview.organization.billingEmail}.`
        : 'This plan is billed outside self-service. Contact us to change the plan, seats or payment method.'}
    </Callout>
  );
}

/** Org admin: organization plan, seat usage, payment status and org invoices (BIL-23). */
export function OrgAdminBilling({
  section,
  onSectionChange,
  notice,
}: {
  section: BillingSection;
  onSectionChange: (next: BillingSection) => void;
  notice?: ReactNode;
}) {
  const [page, setPage] = useState(1);
  const query = useOrgBillingOverview(page, INVOICES_PAGE_SIZE);
  const portal = usePortalLauncher();
  const overview = query.data;

  const title = (
    <NotionTitle
      icon="card"
      title="Billing & seats"
      actions={
        overview?.portalAvailable ? (
          <Button variant="secondary" size="sm" onClick={portal.open} {...portal.buttonProps}>
            Manage in Stripe
          </Button>
        ) : null
      }
    />
  );

  if (query.isLoading) {
    return (
      <NotionPage>
        {title}
        <StatBlocks
          loading
          items={[
            { label: 'Seats used', value: 0 },
            { label: 'Seat limit', value: 0 },
            { label: 'Available', value: 0 },
            { label: 'Renewal', value: 0 },
          ]}
        />
        <BlockSkeleton rows={4} />
      </NotionPage>
    );
  }

  if (query.isError || !overview) {
    return (
      <NotionPage>
        {title}
        <ErrorState
          title="Could not load organization billing"
          error={query.error}
          onRetry={() => void query.refetch()}
          retrying={query.isRefetching}
        />
      </NotionPage>
    );
  }

  const { plan, seats } = overview;
  const usedPercent = seats.limit > 0 ? Math.round((seats.used / seats.limit) * 100) : 0;
  const overLimit = seats.limit > 0 && seats.used > seats.limit;
  const seatTone = overLimit
    ? 'danger'
    : usedPercent >= SEAT_WARNING_PERCENT
      ? 'warning'
      : 'neutral';

  const renewalDate = plan ? (plan.renewsAt ?? plan.endDate) : null;

  const planItems: PropertyItem[] = plan
    ? [
        {
          label: 'Organization',
          icon: 'organization',
          value: formatDisplayName(overview.organization.name),
        },
        { label: 'Plan', icon: 'card', value: plan.planName || PLAN_LABELS[plan.planType] },
        {
          label: 'Status',
          icon: 'check-circle',
          value: plan.cancelAtPeriodEnd ? `Ends on ${formatDate(plan.endDate)}` : 'Active',
        },
        { label: 'Started', icon: 'history', value: formatDate(plan.startDate) },
        ...(plan.renewsAt
          ? [{ label: 'Renews on', icon: 'calendar' as const, value: formatDate(plan.renewsAt) }]
          : []),
      ]
    : [
        {
          label: 'Organization',
          icon: 'organization',
          value: formatDisplayName(overview.organization.name),
        },
      ];

  const planPanel = (
    <>
      {seats.limit > 0 && seatTone !== 'neutral' ? (
        <Callout
          icon="warning"
          tone={seatTone}
          title={overLimit ? 'Seat limit exceeded' : 'Seats are almost full'}
        >
          {overLimit
            ? `${pluralize(seats.used, 'member', 'members')} use ${pluralize(seats.limit, 'seat', 'seats')}. Premium content is blocked for members until the count is back within the limit.`
            : `${usedPercent}% of seats are in use. Add seats before inviting more members.`}
        </Callout>
      ) : null}

      <StatBlocks
        items={[
          { label: 'Seats used', value: seats.used, tone: seatTone, hint: 'Active members' },
          {
            label: 'Seat limit',
            value: plan ? seats.limit : 'Not set',
            hint: plan ? undefined : 'Free plan',
            valueStyle: plan ? 'figure' : 'text',
          },
          {
            label: 'Available',
            value: plan ? seats.available : 'Not set',
            valueStyle: plan ? 'figure' : 'text',
          },
          {
            label: plan?.cancelAtPeriodEnd ? 'Ends on' : 'Renews on',
            value: renewalDate ? formatDate(renewalDate) : 'No renewal date',
            valueStyle: 'text',
          },
        ]}
      />

      {plan ? null : (
        <Callout icon="info" title="No active organization plan">
          Members are on the Free plan until the organization subscribes.
        </Callout>
      )}

      <PropertyList items={planItems} />
      {portal.error ? <InlineAlert tone="error">{portal.error}</InlineAlert> : null}
    </>
  );

  const paymentPanel = (
    <>
      <PropertyList
        items={[
          {
            label: 'Payment method',
            icon: 'card',
            value: plan
              ? overview.paymentMethodOnFile
                ? 'On file'
                : 'None on file'
              : 'No plan to pay for',
          },
          ...(overview.organization.billingEmail
            ? [
                {
                  label: 'Billing email',
                  icon: 'email' as const,
                  value: overview.organization.billingEmail,
                },
              ]
            : []),
        ]}
      />
      {plan && !overview.paymentMethodOnFile ? (
        <Callout icon="warning" tone="warning" title="No payment method on file">
          Renewal may fail without one.
        </Callout>
      ) : null}
      <ManageBillingCallout
        overview={overview}
        onOpenPortal={portal.open}
        portalButtonProps={portal.buttonProps}
      />
      {portal.error ? <InlineAlert tone="error">{portal.error}</InlineAlert> : null}
    </>
  );

  return (
    <NotionPage>
      {title}
      {notice}

      <BillingSections
        items={SECTION_ITEMS}
        value={section}
        onChange={onSectionChange}
        panels={{
          plan: planPanel,
          'payment-methods': paymentPanel,
          history: (
            <OrderHistoryTable
              label="Organization invoices"
              scope="org"
              data={overview.invoices}
              loading={false}
              busy={query.isPlaceholderData}
              onPageChange={setPage}
              emptyTitle="No organization invoices yet"
              emptyMessage="Invoices for the organization plan appear here once it is billed."
            />
          ),
        }}
      />
    </NotionPage>
  );
}
