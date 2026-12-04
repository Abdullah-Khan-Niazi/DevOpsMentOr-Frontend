import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  ErrorState,
  Input,
  InlineAlert,
  PageHeader,
  Pagination,
  Select,
  LoadingState,
  TabPanel,
  TabSwitcher,
  type TabSwitcherItem,
  toast,
} from '@/shared/components';
import { useUrlState } from '@/shared/hooks';
import { BillingKpiStrip } from '../components/BillingKpiStrip';
import {
  useAdminBillingOverview,
  useAdminCoupons,
  useAdminOrders,
  useAdminSubscriptions,
  useAdjustSubscription,
  useCreateCoupon,
  useRefundOrder,
  useToggleCoupon,
} from '../hooks/useAdminBilling';
import type { AdminBillingOverview, AdminSubscriptionRow, PlanType } from '../types';
import { Modal } from '@/shared/components/Modal';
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

function formatDate(iso: string | null): string {
  if (!iso) {
    return '-';
  }
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

interface AdjustDraft {
  planType: PlanType;
  autoRenew: boolean;
  isActive: boolean;
}

function CouponCreateForm({ onClose }: { onClose: () => void }) {
  const create = useCreateCoupon();
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed_amount'>('percentage');
  const [discountValue, setDiscountValue] = useState('');
  const [maxUses, setMaxUses] = useState('1');
  const [expiresAt, setExpiresAt] = useState(() => {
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
    if (!expiresAt || new Date(`${expiresAt}T23:59:59.999Z`) <= new Date()) {
      nextErrors.expiresAt = 'Choose a date after today';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    create.mutate(
      {
        code: normalizedCode,
        discountType,
        discountValue: value,
        maxUses: Number.isFinite(max) && max >= 1 ? Math.floor(max) : undefined,
        expiresAt: new Date(`${expiresAt}T23:59:59.999Z`).toISOString(),
      },
      {
        onSuccess: () => onClose(),
      },
    );
  };

  return (
    <div className="admin-billing__form">
      <Input
        label="Code"
        value={code}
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
        min={new Date().toISOString().slice(0, 10)}
      />
      <div className="admin-billing__form-actions">
        <Button variant="ghost" size="sm" onClick={onClose} disabled={create.isPending}>
          Cancel
        </Button>
        <Button
          size="sm"
          onClick={submit}
          status={create.isPending ? 'loading' : 'idle'}
          statusLabels={{ loading: 'Creating…' }}
        >
          Create
        </Button>
      </div>
      {create.isError ? (
        <InlineAlert tone="error">
          {getErrorMessage(create.error, 'The coupon was not created. Try again.')}
        </InlineAlert>
      ) : null}
    </div>
  );
}

/** SCR-F9-05: platform billing administration (BIL-15..22). */
export function AdminBillingPage() {
  const [tab, setTab] = useUrlState<AdminTab>('tab', TAB_IDS, 'subscriptions');
  const [page, setPage] = useState(1);
  const [adjusting, setAdjusting] = useState<AdminSubscriptionRow | null>(null);
  const [draft, setDraft] = useState<AdjustDraft | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);
  const [refunding, setRefunding] = useState<{ orderId: number; orderNumber: string } | null>(null);

  const overview = useAdminBillingOverview();
  const subscriptions = useAdminSubscriptions({ page, limit: 20 });
  const orders = useAdminOrders({ page, limit: 20 });
  const coupons = useAdminCoupons({ page, limit: 20 });
  const adjust = useAdjustSubscription();
  const toggleCoupon = useToggleCoupon();
  const refund = useRefundOrder();

  const active = tab === 'subscriptions' ? subscriptions : tab === 'orders' ? orders : coupons;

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
    return (
      <LoadingState stages={['Loading billing overview', 'Totalling subscriptions and revenue']} />
    );
  }

  if (overview.isError) {
    return <ErrorState title="Could not load billing" message="Please try again later." />;
  }

  return (
    <div className="admin-billing">
      <PageHeader title="Billing" />

      <BillingKpiStrip overview={overview.data as AdminBillingOverview} />

      <TabSwitcher
        items={TAB_ITEMS}
        value={tab}
        onChange={(next) => {
          setTab(next);
          setPage(1);
        }}
        ariaLabel="Billing sections"
        idPrefix="billing"
      />

      {active.isLoading ? <LoadingState label={`Loading ${tab} list`} /> : null}
      {active.isError ? <p className="admin-billing__hint">Could not load data.</p> : null}

      <TabPanel idPrefix="billing" id="subscriptions" active={tab === 'subscriptions'}>
        {!subscriptions.isLoading && !subscriptions.isError ? (
          <div className="admin-billing__scroll">
            <table className="admin-billing__table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Plan</th>
                  <th>Auto-renew</th>
                  <th>Status</th>
                  <th>Renews on</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(subscriptions.data?.items ?? []).map((row) => (
                  <tr key={row.subscriptionId}>
                    <td>{row.userEmail || row.userFullName || `User #${row.userId}`}</td>
                    <td>{row.planName}</td>
                    <td>{row.autoRenew ? 'On' : 'Off'}</td>
                    <td>{row.isActive ? 'Active' : 'Inactive'}</td>
                    <td>{formatDate(row.endDate)}</td>
                    <td>
                      <Button variant="ghost" size="sm" onClick={() => openAdjust(row)}>
                        Adjust
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </TabPanel>

      <TabPanel idPrefix="billing" id="orders" active={tab === 'orders'}>
        {!orders.isLoading && !orders.isError ? (
          <div className="admin-billing__scroll">
            <table className="admin-billing__table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>User</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Paid</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {(orders.data?.items ?? []).map((row) => (
                  <tr key={row.orderId}>
                    <td>{row.orderNumber}</td>
                    <td>{row.userEmail || row.userFullName || `User #${row.userId}`}</td>
                    <td>{formatMoney(row.finalAmount, row.currency)}</td>
                    <td>{ORDER_STATUS_LABELS[row.status]}</td>
                    <td>{formatDate(row.paidAt)}</td>
                    <td>
                      {row.status === 'paid' ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            setRefunding({ orderId: row.orderId, orderNumber: row.orderNumber })
                          }
                        >
                          Flag refund
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </TabPanel>

      <TabPanel idPrefix="billing" id="coupons" active={tab === 'coupons'}>
        {!coupons.isLoading && !coupons.isError ? (
          <div className="admin-billing__coupons">
            <div className="admin-billing__coupons-header">
              <Button size="sm" onClick={() => setCouponOpen(true)}>
                New coupon
              </Button>
            </div>
            <div className="admin-billing__scroll">
              <table className="admin-billing__table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Redeemed</th>
                    <th>Expires</th>
                    <th>Active</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {(coupons.data?.items ?? []).map((row) => (
                    <tr key={row.couponId}>
                      <td>{row.code}</td>
                      <td>
                        {row.discountType === 'percentage'
                          ? `${row.discountValue}%`
                          : `$${row.discountValue.toFixed(2)}`}
                      </td>
                      <td>
                        {row.usedCount}
                        {row.maxUses > 0 ? ` / ${row.maxUses}` : ''}
                      </td>
                      <td>{formatDate(row.expiresAt)}</td>
                      <td>{row.isActive ? 'Yes' : 'No'}</td>
                      <td>
                        <Button
                          variant="ghost"
                          size="sm"
                          isLoading={toggleCoupon.isPending}
                          onClick={() =>
                            toggleCoupon.mutate({ couponId: row.couponId, isActive: !row.isActive })
                          }
                        >
                          {row.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </TabPanel>

      {active.data && active.data.total > active.data.limit ? (
        <Pagination
          page={active.data.page}
          pageSize={active.data.limit}
          total={active.data.total}
          totalPages={Math.ceil(active.data.total / active.data.limit)}
          onPageChange={setPage}
        />
      ) : null}

      {adjusting && draft ? (
        <Modal open title={`Adjust ${adjusting.planName}`} onClose={() => setAdjusting(null)}>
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
        </Modal>
      ) : null}

      {couponOpen ? (
        <Modal open title="New coupon" onClose={() => setCouponOpen(false)}>
          <CouponCreateForm onClose={() => setCouponOpen(false)} />
        </Modal>
      ) : null}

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
    </div>
  );
}

export default AdminBillingPage;
