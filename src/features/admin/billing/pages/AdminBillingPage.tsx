import { formatDate, formatDisplayName } from '@/shared/utils';
import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  DataTable,
  DataToolbar,
  Drawer,
  EmptyState,
  ErrorState,
  IconButton,
  Input,
  InlineAlert,
  NotionPage,
  NotionPageSkeleton,
  NotionTitle,
  Pagination,
  SearchInput,
  Select,
  StatBlocks,
  Switch,
  BlockSkeleton,
  TabPanel,
  TabSwitcher,
  type DataTableColumn,
  type TabSwitcherItem,
  toast,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { mutationStatus, useDebounce, useUrlState } from '@/shared/hooks';
import {
  useAdminBillingOverview,
  useAdminCoupons,
  useAdminOrders,
  useAdminSubscriptions,
  useAdjustSubscription,
  useCreateCoupon,
  useRefundOrder,
  useToggleCoupon,
  useUpdateCoupon,
  useDeleteCoupon,
} from '../hooks/useAdminBilling';
import type { AdminCouponRow, AdminOrderRow, AdminSubscriptionRow, PlanType } from '../types';
import { getErrorMessage } from '@/shared/services/apiError';
import './admin-billing.css';

const TAB_IDS = ['subscriptions', 'orders', 'coupons'] as const;
type AdminTab = (typeof TAB_IDS)[number];

const TAB_ITEMS: ReadonlyArray<TabSwitcherItem<AdminTab>> = [
  { id: 'subscriptions', label: 'Subscriptions', icon: 'card' },
  { id: 'orders', label: 'Orders', icon: 'payments' },
  { id: 'coupons', label: 'Coupons', icon: 'sparkles' },
];

const PLAN_LABELS: Record<PlanType, string> = {
  free: 'Free',
  premium: 'Premium',
  enterprise: 'Enterprise',
  student: 'Student',
};

const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  paid: 'Paid',
  failed: 'Failed',
  refunded: 'Refunded',
  cancelled: 'Cancelled',
};

function formatMoney(value: number, currency: string): string {
  return `${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

const PAGE_SIZE = 20;

function userLabel(row: { userEmail: string; userFullName: string | null; userId: number }) {
  return (
    <>
      <div className="font-medium text-card-foreground">
        {row.userFullName || row.userEmail || `User #${row.userId}`}
      </div>
      {row.userFullName && row.userEmail ? (
        <div className="font-mono text-xs text-muted">{row.userEmail}</div>
      ) : null}
    </>
  );
}

interface AdjustDraft {
  planType: PlanType;
  autoRenew: boolean;
  isActive: boolean;
}

function CouponForm({ onClose, coupon }: { onClose: () => void; coupon?: AdminCouponRow }) {
  const editing = coupon !== undefined;
  const createCoupon = useCreateCoupon();
  const updateCoupon = useUpdateCoupon();
  const create = editing ? updateCoupon : createCoupon;
  const [code, setCode] = useState(coupon?.code ?? '');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed_amount'>(
    coupon?.discountType ?? 'percentage',
  );
  const [discountValue, setDiscountValue] = useState(coupon ? String(coupon.discountValue) : '');
  const [maxUses, setMaxUses] = useState(coupon ? String(coupon.maxUses) : '1');
  const [expiresAt, setExpiresAt] = useState(() => {
    if (coupon) return coupon.expiresAt.slice(0, 10);
    const date = new Date();
    date.setDate(date.getDate() + 30);
    return date.toISOString().slice(0, 10);
  });

  const [errors, setErrors] = useState<{
    code?: string;
    discountValue?: string;
    expiresAt?: string;
  }>({});

  const submit = (): void => {
    const value = Number(discountValue);
    const max = Number(maxUses);
    const normalizedCode = code.trim().toUpperCase();
    const nextErrors: typeof errors = {};
    if (!code.trim()) {
      nextErrors.code = 'Enter a coupon code, like SUMMER25';
    }
    if (!Number.isFinite(value) || value <= 0) {
      nextErrors.discountValue =
        discountType === 'percentage'
          ? 'Enter a percentage above 0, like 25'
          : 'Enter an amount above 0, like 20.00';
    } else if (discountType === 'percentage' && value > 100) {
      nextErrors.discountValue = 'Percentage must be 100 or less, like 25';
    }
    if (!expiresAt || (!editing && new Date(`${expiresAt}T23:59:59.999Z`) <= new Date())) {
      nextErrors.expiresAt = 'Choose a date after today';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    const fields = {
      discountType,
      discountValue: value,
      maxUses: Number.isFinite(max) && max >= 1 ? Math.floor(max) : undefined,
      expiresAt: new Date(`${expiresAt}T23:59:59.999Z`).toISOString(),
    };
    if (coupon) {
      updateCoupon.mutate(
        { couponId: coupon.couponId, payload: fields },
        { onSuccess: () => onClose() },
      );
    } else {
      createCoupon.mutate({ code: normalizedCode, ...fields }, { onSuccess: () => onClose() });
    }
  };

  return (
    <div className="admin-billing__form">
      <Input
        label="Code"
        value={code}
        readOnly={editing}
        hint={editing ? 'The code cannot change once a coupon exists.' : undefined}
        error={errors.code}
        onChange={(e) => {
          setCode(e.target.value);
          setErrors((prev) => ({ ...prev, code: undefined }));
        }}
        placeholder="SUMMER25"
      />
      <Select
        label="Type"
        value={discountType}
        onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed_amount')}
        options={[
          { value: 'percentage', label: 'Percentage' },
          { value: 'fixed_amount', label: 'Fixed amount' },
        ]}
      />
      <Input
        label={discountType === 'percentage' ? 'Percent off' : 'Amount off'}
        value={discountValue}
        error={errors.discountValue}
        onChange={(e) => {
          setDiscountValue(e.target.value);
          setErrors((prev) => ({ ...prev, discountValue: undefined }));
        }}
        placeholder={discountType === 'percentage' ? '25' : '20.00'}
      />
      <Input
        label="Max uses"
        value={maxUses}
        onChange={(e) => setMaxUses(e.target.value)}
        placeholder="1"
      />
      <Input
        label="Expires (UTC)"
        type="date"
        value={expiresAt}
        error={errors.expiresAt}
        onChange={(e) => {
          setExpiresAt(e.target.value);
          setErrors((prev) => ({ ...prev, expiresAt: undefined }));
        }}
        min={editing ? undefined : new Date().toISOString().slice(0, 10)}
      />
      <div className="admin-billing__form-actions">
        <Button variant="ghost" size="sm" onClick={onClose} disabled={create.isPending}>
          Cancel
        </Button>
        <Button
          size="sm"
          onClick={submit}
          status={create.isPending ? 'loading' : 'idle'}
          statusLabels={{ loading: editing ? 'Saving…' : 'Creating…' }}
        >
          {editing ? 'Save' : 'Create'}
        </Button>
      </div>
      {create.isError ? (
        <InlineAlert tone="error">
          {getErrorMessage(create.error, 'The coupon was not saved. Try again.')}
        </InlineAlert>
      ) : null}
    </div>
  );
}

/** SCR-F9-05: platform billing administration (BIL-15..22). */
export function AdminBillingPage() {
  const [tab, setTab] = useUrlState<AdminTab>('tab', TAB_IDS, 'subscriptions');
  const [page, setPage] = useState(1);
  const [searchDraft, setSearchDraft] = useState('');
  const search = useDebounce(searchDraft.trim(), 350);
  const [planFilter, setPlanFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [lastFilterKey, setLastFilterKey] = useState('||');
  const filterKey = `${search}|${planFilter}|${statusFilter}`;
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setPage(1);
  }
  const [adjusting, setAdjusting] = useState<AdminSubscriptionRow | null>(null);
  const [draft, setDraft] = useState<AdjustDraft | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);
  const [refunding, setRefunding] = useState<{ orderId: number; orderNumber: string } | null>(null);

  const overview = useAdminBillingOverview();
  const subscriptions = useAdminSubscriptions(
    { page, limit: PAGE_SIZE, search: search || undefined, planType: planFilter || undefined },
    tab === 'subscriptions',
  );
  const orders = useAdminOrders(
    { page, limit: PAGE_SIZE, search: search || undefined, status: statusFilter || undefined },
    tab === 'orders',
  );
  const coupons = useAdminCoupons(
    { page, limit: PAGE_SIZE, search: search || undefined },
    tab === 'coupons',
  );
  // Failed payments: the overview has no such figure, so read the total of the filtered order list.
  const failedOrders = useAdminOrders({ page: 1, limit: 1, status: 'failed' });
  const adjust = useAdjustSubscription();
  const toggleCoupon = useToggleCoupon();
  const deleteCoupon = useDeleteCoupon();
  const [editingCoupon, setEditingCoupon] = useState<AdminCouponRow | null>(null);
  const [deletingCoupon, setDeletingCoupon] = useState<AdminCouponRow | null>(null);
  const refund = useRefundOrder();

  const active = tab === 'subscriptions' ? subscriptions : tab === 'orders' ? orders : coupons;
  const filtersActive = searchDraft !== '' || planFilter !== '' || statusFilter !== '';
  const resetFilters = (): void => {
    setSearchDraft('');
    setPlanFilter('');
    setStatusFilter('');
  };

  const subscriptionColumns: DataTableColumn<AdminSubscriptionRow>[] = [
    { id: 'user', header: 'User', render: userLabel },
    {
      id: 'plan',
      header: 'Plan',
      nowrap: true,
      sortValue: (row) => row.planName.toLowerCase(),
      render: (row) => row.planName,
    },
    {
      id: 'organization',
      header: 'Organization',
      hideBelow: 'xl',
      muted: true,
      sortValue: (row) => (row.organizationName ?? '').toLowerCase(),
      render: (row) => (row.organizationName ? formatDisplayName(row.organizationName) : '-'),
    },
    {
      id: 'autoRenew',
      header: 'Auto-renew',
      hideBelow: 'lg',
      muted: true,
      sortValue: (row) => (row.autoRenew ? 1 : 0),
      render: (row) => (row.autoRenew ? 'On' : 'Off'),
    },
    {
      id: 'status',
      header: 'Status',
      hideBelow: 'sm',
      sortValue: (row) => (row.isActive ? 1 : 0),
      render: (row) => (row.isActive ? 'Active' : 'Inactive'),
    },
    {
      id: 'endDate',
      header: 'Renews on',
      hideBelow: 'md',
      align: 'end',
      nowrap: true,
      muted: true,
      sortValue: (row) => (row.endDate ? new Date(row.endDate).getTime() : 0),
      render: (row) => formatDate(row.endDate),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (row) => (
        <IconButton
          icon="edit"
          label={`Adjust subscription for ${row.userEmail || `user #${row.userId}`}`}
          onClick={() => openAdjust(row)}
        />
      ),
    },
  ];

  const orderColumns: DataTableColumn<AdminOrderRow>[] = [
    {
      id: 'order',
      header: 'Order',
      sortValue: (row) => row.orderNumber,
      render: (row) => (
        <>
          <div className="font-mono text-sm font-medium text-card-foreground">
            {row.orderNumber}
          </div>
          <div className="text-xs text-muted">{row.userEmail || `User #${row.userId}`}</div>
        </>
      ),
    },
    {
      id: 'total',
      header: 'Total',
      align: 'end',
      nowrap: true,
      sortValue: (row) => row.finalAmount,
      render: (row) => formatMoney(row.finalAmount, row.currency),
    },
    {
      id: 'status',
      header: 'Status',
      hideBelow: 'sm',
      nowrap: true,
      sortValue: (row) => row.status,
      render: (row) => ORDER_STATUS_LABELS[row.status],
    },
    {
      id: 'paidAt',
      header: 'Paid',
      hideBelow: 'md',
      align: 'end',
      nowrap: true,
      muted: true,
      sortValue: (row) => (row.paidAt ? new Date(row.paidAt).getTime() : 0),
      render: (row) => formatDate(row.paidAt),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      render: (row) =>
        row.status === 'paid' ? (
          <IconButton
            icon="flag"
            label={`Flag refund for ${row.orderNumber}`}
            onClick={() => setRefunding({ orderId: row.orderId, orderNumber: row.orderNumber })}
          />
        ) : null,
    },
  ];

  const couponColumns: DataTableColumn<AdminCouponRow>[] = [
    {
      id: 'code',
      header: 'Code',
      sortValue: (row) => row.code,
      render: (row) => (
        <>
          <div className="font-mono text-sm font-medium text-card-foreground">{row.code}</div>
          {row.description ? <div className="text-xs text-muted">{row.description}</div> : null}
        </>
      ),
    },
    {
      id: 'discount',
      header: 'Discount',
      nowrap: true,
      sortValue: (row) => row.discountValue,
      render: (row) =>
        row.discountType === 'percentage'
          ? `${row.discountValue}%`
          : `$${row.discountValue.toFixed(2)}`,
    },
    {
      id: 'redeemed',
      header: 'Redeemed',
      hideBelow: 'md',
      align: 'end',
      nowrap: true,
      muted: true,
      sortValue: (row) => row.usedCount,
      render: (row) => `${row.usedCount}${row.maxUses > 0 ? ` / ${row.maxUses}` : ''}`,
    },
    {
      id: 'expiresAt',
      header: 'Expires',
      hideBelow: 'lg',
      align: 'end',
      nowrap: true,
      muted: true,
      sortValue: (row) => new Date(row.expiresAt).getTime(),
      render: (row) => formatDate(row.expiresAt),
    },
    {
      id: 'active',
      header: 'Active',
      sortValue: (row) => (row.isActive ? 1 : 0),
      render: (row) => (
        <Switch
          hideLabel
          label={`Active: ${row.code}`}
          checked={row.isActive}
          status={
            toggleCoupon.variables?.couponId === row.couponId
              ? mutationStatus(toggleCoupon)
              : 'idle'
          }
          onCheckedChange={(next) =>
            toggleCoupon.mutate({ couponId: row.couponId, isActive: next })
          }
        />
      ),
    },
    {
      id: 'actions',
      header: 'Actions',
      srOnlyHeader: true,
      align: 'end',
      nowrap: true,
      render: (row) => (
        <div className="flex items-center justify-end gap-1">
          <IconButton
            icon="edit"
            label={`Edit ${row.code}`}
            onClick={() => setEditingCoupon(row)}
          />
          {row.usedCount === 0 ? (
            <IconButton
              icon="delete"
              label={`Delete ${row.code}`}
              onClick={() => setDeletingCoupon(row)}
            />
          ) : null}
        </div>
      ),
    },
  ];

  const openAdjust = (row: AdminSubscriptionRow): void => {
    setAdjusting(row);
    setDraft({ planType: row.planType, autoRenew: row.autoRenew, isActive: row.isActive });
  };

  const saveAdjust = (): void => {
    if (!adjusting || !draft) {
      return;
    }
    adjust.mutate(
      {
        subscriptionId: adjusting.subscriptionId,
        payload: {
          planType: draft.planType,
          autoRenew: draft.autoRenew,
          isActive: draft.isActive,
        },
      },
      {
        onSuccess: () => {
          setAdjusting(null);
          setDraft(null);
        },
        onError: (error) =>
          toast.error(getErrorMessage(error, 'The subscription was not updated. Try again.')),
      },
    );
  };

  if (overview.isLoading) {
    return <NotionPageSkeleton label="Loading billing overview" stats={5} sections={1} />;
  }

  if (overview.isError) {
    return (
      <ErrorState
        title="Could not load billing"
        error={overview.error}
        onRetry={() => void overview.refetch()}
        retrying={overview.isRefetching}
      />
    );
  }

  const data = overview.data;
  if (!data) return null;
  const planBreakdown = Object.entries(data.byPlan)
    .filter(([, count]) => count > 0)
    .map(([plan, count]) => `${count} ${PLAN_LABELS[plan as PlanType] ?? plan}`)
    .join(' · ');
  const goTo = (next: AdminTab, status = '') => {
    setTab(next);
    setPage(1);
    resetFilters();
    if (status) setStatusFilter(status);
  };

  const listState = (
    query: { isLoading: boolean; isError: boolean; error: unknown; refetch: () => unknown },
    count: number,
    emptyTitle: string,
  ) =>
    query.isLoading ? (
      <BlockSkeleton rows={5} />
    ) : query.isError ? (
      <ErrorState error={query.error} onRetry={() => void query.refetch()} />
    ) : count === 0 ? (
      <EmptyState icon={filtersActive ? 'search' : 'list'} title={emptyTitle} />
    ) : null;

  return (
    <NotionPage>
      <NotionTitle
        icon="payments"
        title="Billing"
        actions={
          <>
            <Button variant="secondary" size="sm" iconName="layers" href={ROUTES.ADMIN_PLANS}>
              Plans
            </Button>
            <Button variant="primary" size="sm" iconName="plus" onClick={() => setCouponOpen(true)}>
              New coupon
            </Button>
          </>
        }
      />

      <StatBlocks
        items={[
          {
            label: 'MRR estimate',
            value: `$${data.monthlyRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`,
          },
          {
            label: 'Active subscriptions',
            value: data.activeSubscriptions,
            hint: planBreakdown || undefined,
            onClick: () => goTo('subscriptions'),
          },
          {
            label: 'Failed payments',
            value: failedOrders.data?.total ?? '-',
            tone: (failedOrders.data?.total ?? 0) > 0 ? 'danger' : 'neutral',
            onClick: () => goTo('orders', 'failed'),
          },
          {
            label: 'Pending refunds',
            value: data.openRefundFlags,
            tone: data.openRefundFlags > 0 ? 'warning' : 'neutral',
            onClick: () => goTo('orders'),
          },
          {
            label: 'Active coupons',
            value: data.activeCoupons,
            onClick: () => goTo('coupons'),
          },
        ]}
      />

      <DataToolbar>
        <TabSwitcher
          items={TAB_ITEMS}
          value={tab}
          onChange={(next) => {
            setTab(next);
            setPage(1);
            resetFilters();
          }}
          ariaLabel="Billing sections"
          idPrefix="billing"
        />
        <SearchInput
          label={
            tab === 'coupons'
              ? 'Search coupon code'
              : tab === 'orders'
                ? 'Search order number or email'
                : 'Search name or email'
          }
          size="sm"
          className="min-w-0 flex-1 basis-56"
          value={searchDraft}
          onValueChange={setSearchDraft}
        />
        {tab === 'subscriptions' ? (
          <Select
            aria-label="Filter by plan"
            size="sm"
            inline
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            options={Object.entries(PLAN_LABELS).map(([value, label]) => ({ value, label }))}
            placeholder="All plans"
          />
        ) : null}
        {tab === 'orders' ? (
          <Select
            aria-label="Filter by status"
            size="sm"
            inline
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={Object.entries(ORDER_STATUS_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
            placeholder="All statuses"
          />
        ) : null}
        {filtersActive ? (
          <Button variant="ghost" size="sm" onClick={resetFilters}>
            Reset
          </Button>
        ) : null}
      </DataToolbar>

      <TabPanel idPrefix="billing" id="subscriptions" active={tab === 'subscriptions'}>
        {listState(
          subscriptions,
          subscriptions.data?.items.length ?? 0,
          filtersActive ? 'No subscriptions match' : 'No subscriptions yet',
        ) ?? (
          <DataTable
            label="Subscriptions"
            rows={subscriptions.data?.items ?? []}
            rowKey={(row) => row.subscriptionId}
            columns={subscriptionColumns}
            busy={subscriptions.isPlaceholderData}
          />
        )}
      </TabPanel>

      <TabPanel idPrefix="billing" id="orders" active={tab === 'orders'}>
        {listState(
          orders,
          orders.data?.items.length ?? 0,
          filtersActive ? 'No orders match' : 'No orders yet',
        ) ?? (
          <DataTable
            label="Orders"
            rows={orders.data?.items ?? []}
            rowKey={(row) => row.orderId}
            columns={orderColumns}
            busy={orders.isPlaceholderData}
          />
        )}
      </TabPanel>

      <TabPanel idPrefix="billing" id="coupons" active={tab === 'coupons'}>
        {listState(
          coupons,
          coupons.data?.items.length ?? 0,
          filtersActive ? 'No coupons match' : 'No coupons yet',
        ) ?? (
          <DataTable
            label="Coupons"
            rows={coupons.data?.items ?? []}
            rowKey={(row) => row.couponId}
            columns={couponColumns}
            busy={coupons.isPlaceholderData}
          />
        )}
      </TabPanel>

      {active.data && !active.isError ? (
        <Pagination
          page={active.data.page}
          pageSize={active.data.limit}
          total={active.data.total}
          totalPages={Math.ceil(active.data.total / active.data.limit)}
          onPageChange={setPage}
          isLoading={active.isPlaceholderData}
        />
      ) : null}

      {adjusting && draft ? (
        <Drawer
          open
          title={`Adjust ${adjusting.planName}`}
          onClose={() => setAdjusting(null)}
          busy={adjust.isPending}
        >
          <div className="admin-billing__form">
            <Select
              label="Plan"
              value={draft.planType}
              onChange={(e) => setDraft({ ...draft, planType: e.target.value as PlanType })}
              options={Object.entries(PLAN_LABELS).map(([value, label]) => ({ value, label }))}
            />
            <Select
              label="Auto-renew"
              value={draft.autoRenew ? '1' : '0'}
              onChange={(e) => setDraft({ ...draft, autoRenew: e.target.value === '1' })}
              options={[
                { value: '1', label: 'On' },
                { value: '0', label: 'Off' },
              ]}
            />
            <Select
              label="Status"
              value={draft.isActive ? '1' : '0'}
              onChange={(e) => setDraft({ ...draft, isActive: e.target.value === '1' })}
              options={[
                { value: '1', label: 'Active' },
                { value: '0', label: 'Inactive' },
              ]}
            />
            <div className="admin-billing__form-actions">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAdjusting(null)}
                disabled={adjust.isPending}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                status={adjust.isPending ? 'loading' : 'idle'}
                statusLabels={{ loading: 'Saving…' }}
                onClick={saveAdjust}
              >
                Save
              </Button>
            </div>
            {adjust.isError ? <p className="admin-billing__error">{adjust.error.message}</p> : null}
          </div>
        </Drawer>
      ) : null}

      {couponOpen ? (
        <Drawer open title="New coupon" onClose={() => setCouponOpen(false)}>
          <CouponForm onClose={() => setCouponOpen(false)} />
        </Drawer>
      ) : null}

      {editingCoupon ? (
        <Drawer open title={`Edit ${editingCoupon.code}`} onClose={() => setEditingCoupon(null)}>
          <CouponForm coupon={editingCoupon} onClose={() => setEditingCoupon(null)} />
        </Drawer>
      ) : null}

      <ConfirmDialog
        open={deletingCoupon !== null}
        tone="danger"
        title={deletingCoupon ? `Delete ${deletingCoupon.code}?` : 'Delete coupon?'}
        message="The coupon is removed for good."
        consequence="Only coupons that were never redeemed can be deleted. To stop using a redeemed coupon, switch it off instead."
        confirmLabel="Delete coupon"
        statusLabels={{ loading: 'Deleting…', success: 'Deleted', error: "Couldn't delete" }}
        onCancel={() => setDeletingCoupon(null)}
        onConfirm={() =>
          deleteCoupon.mutateAsync(deletingCoupon?.couponId ?? 0).then(() => {
            setDeletingCoupon(null);
            toast.success('Coupon deleted.');
          })
        }
        onError={(error) =>
          toast.error(getErrorMessage(error, 'The coupon was not deleted. Try again.'))
        }
      />

      <ConfirmDialog
        open={refunding !== null}
        tone="warning"
        title={refunding ? `Flag refund for ${refunding.orderNumber}?` : 'Flag refund?'}
        message="The payment will be marked for refund processing."
        consequence="Flagged orders are counted in the open refund flags on this page."
        confirmLabel="Flag refund"
        statusLabels={{ loading: 'Flagging…', success: 'Flagged', error: "Couldn't flag" }}
        onCancel={() => setRefunding(null)}
        onConfirm={() =>
          refund.mutateAsync(refunding?.orderId ?? 0).then(() => {
            setRefunding(null);
            toast.success('Refund flagged.');
          })
        }
        onError={(error) =>
          toast.error(getErrorMessage(error, 'Could not flag the refund. Try again.'))
        }
      />
    </NotionPage>
  );
}

export default AdminBillingPage;
