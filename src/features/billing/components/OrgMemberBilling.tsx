import type { ReactNode } from 'react';
import {
  BlockSkeleton,
  Callout,
  ErrorState,
  NotionPage,
  NotionTitle,
  PropertyList,
  type PropertyItem,
} from '@/shared/components';
import { useCurrentSubscription, usePlans } from '../hooks/useBilling';
import { formatDisplayName } from '@/shared/utils';
import { formatDate } from './billingFormat';

/**
 * Org students and professors: access comes from the organization. Only BIL-03
 * (authenticated, no billing permission) is called; there are no payment
 * methods, upgrades, cancellations or seat figures here.
 */
export function OrgMemberBilling({ notice }: { notice?: ReactNode }) {
  const current = useCurrentSubscription();
  const catalog = usePlans();

  if (current.isLoading) {
    return (
      <NotionPage>
        <NotionTitle icon="card" title="Billing" />
        <BlockSkeleton rows={3} />
      </NotionPage>
    );
  }

  const organization = current.data?.organization ?? null;
  const subscription = current.data?.subscription ?? null;
  const tier = catalog.data?.plans.find((plan) => plan.planType === current.data?.planType);
  const orgName = organization?.name ? formatDisplayName(organization.name) : 'your organization';

  const items: PropertyItem[] = [
    ...(organization
      ? [
          {
            label: 'Organization',
            icon: 'organization' as const,
            value: formatDisplayName(organization.name),
          },
        ]
      : []),
    {
      label: 'Plan',
      icon: 'card',
      value: subscription ? (tier?.displayName ?? subscription.planName) : 'No active plan',
    },
    ...(subscription?.endDate
      ? [
          {
            label: 'Valid until',
            icon: 'calendar' as const,
            value: formatDate(subscription.endDate),
          },
        ]
      : []),
  ];

  return (
    <NotionPage>
      <NotionTitle icon="card" title="Billing" />
      {notice}

      {current.isError ? (
        <ErrorState
          compact
          title="Could not load your plan"
          error={current.error}
          onRetry={() => void current.refetch()}
          retrying={current.isRefetching}
        />
      ) : (
        <>
          <Callout icon="organization" title={`Billing is handled by ${orgName}`}>
            {subscription
              ? 'Your organization pays for your plan, so there is nothing to pay or manage here.'
              : `${orgName} has no active plan right now. Ask your organization admin about access to premium content.`}
          </Callout>
          <PropertyList items={items} />
        </>
      )}
    </NotionPage>
  );
}
