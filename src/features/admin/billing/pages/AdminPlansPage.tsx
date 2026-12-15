import { useState } from 'react';
import {
  Button,
  BlockSkeleton,
  DataTable,
  Drawer,
  ErrorState,
  IconButton,
  InlineAlert,
  Input,
  NotionPage,
  NotionTitle,
  Switch,
  Textarea,
  type DataTableColumn,
  toast,
} from '@/shared/components';
import { mutationStatus } from '@/shared/hooks';
import { getErrorMessage } from '@/shared/services/apiError';
import { useAdminPlans, useUpdatePlan } from '../hooks/useAdminBilling';
import type { AdminPlanRow, UpdatePlanPayload } from '../types';
import './admin-billing.css';

const FEATURE_FLAGS: ReadonlyArray<{
  key: keyof AdminPlanRow['features'] & string;
  label: string;
}> = [
  { key: 'premiumLabsAccess', label: 'Premium labs' },
  { key: 'premiumCoursesAccess', label: 'Premium courses' },
  { key: 'labExtensionAllowed', label: 'Lab session extensions' },
  { key: 'aiMentorAccess', label: 'AI mentor' },
  { key: 'certificatesIncluded', label: 'Certificates' },
  { key: 'downloadableResources', label: 'Downloadable resources' },
  { key: 'prioritySupport', label: 'Priority support' },
];

type BooleanFeature =
  | 'premiumLabsAccess'
  | 'premiumCoursesAccess'
  | 'labExtensionAllowed'
  | 'aiMentorAccess'
  | 'certificatesIncluded'
  | 'downloadableResources'
  | 'prioritySupport';

interface Draft {
  displayName: string;
  description: string;
  monthly: string;
  annual: string;
  seatLimit: string;
  labTtlHours: string;
  sortOrder: string;
  stripeMonthly: string;
  stripeAnnual: string;
  flags: Record<BooleanFeature, boolean>;
  isPublic: boolean;
  isActive: boolean;
}

function toDraft(plan: AdminPlanRow): Draft {
  const f = plan.features;
  return {
    displayName: plan.displayName,
    description: plan.description ?? '',
    monthly: plan.monthlyPriceUsd.toFixed(2),
    annual: plan.annualPriceUsd.toFixed(2),
    seatLimit: String(plan.seatLimit),
    labTtlHours: String(f.labTtlHours),
    sortOrder: String(plan.sortOrder),
    stripeMonthly: plan.stripePriceIdMonthly ?? '',
    stripeAnnual: plan.stripePriceIdAnnual ?? '',
    flags: {
      premiumLabsAccess: f.premiumLabsAccess,
      premiumCoursesAccess: f.premiumCoursesAccess,
      labExtensionAllowed: f.labExtensionAllowed,
      aiMentorAccess: f.aiMentorAccess,
      certificatesIncluded: f.certificatesIncluded,
      downloadableResources: f.downloadableResources,
      prioritySupport: f.prioritySupport,
    },
    isPublic: plan.isPublic,
    isActive: plan.isActive,
  };
}

const STRIPE_ID = /^price_[A-Za-z0-9]{6,200}$/;

type Errors = Partial<
  Record<
    | 'displayName'
    | 'monthly'
    | 'annual'
    | 'seatLimit'
    | 'labTtlHours'
    | 'sortOrder'
    | 'stripeMonthly'
    | 'stripeAnnual',
    string
  >
>;

function validate(plan: AdminPlanRow, d: Draft): Errors {
  const e: Errors = {};
  const monthly = Number(d.monthly);
  const annual = Number(d.annual);
  if (d.displayName.trim().length < 2) e.displayName = 'Enter a name of at least 2 characters';
  if (!Number.isFinite(monthly) || monthly < 0 || monthly > 100000)
    e.monthly = 'Enter a price from 0 to 100000, like 19.00';
  if (!Number.isFinite(annual) || annual < 0 || annual > 100000)
    e.annual = 'Enter a price from 0 to 100000, like 190.00';
  if (!e.monthly && !e.annual) {
    if (annual > monthly * 12 + 0.001)
      e.annual = 'The annual price cannot be more than twelve monthly payments';
    else if (monthly === 0 && annual !== 0)
      e.annual = 'A free monthly price must also be free annually';
    if (plan.planType === 'free' && (monthly !== 0 || annual !== 0))
      e.monthly = 'The Free plan stays free';
  }
  const seats = Number(d.seatLimit);
  if (!Number.isInteger(seats) || seats < 0 || seats > 100000)
    e.seatLimit = 'Enter a whole number from 0 to 100000';
  const ttl = Number(d.labTtlHours);
  if (!Number.isInteger(ttl) || ttl < 1 || ttl > 24)
    e.labTtlHours = 'Enter whole hours from 1 to 24';
  const order = Number(d.sortOrder);
  if (!Number.isInteger(order) || order < 0 || order > 1000)
    e.sortOrder = 'Enter a whole number from 0 to 1000';
  if (d.stripeMonthly.trim() && !STRIPE_ID.test(d.stripeMonthly.trim()))
    e.stripeMonthly = 'Stripe price ids look like price_1AbC…';
  if (d.stripeAnnual.trim() && !STRIPE_ID.test(d.stripeAnnual.trim()))
    e.stripeAnnual = 'Stripe price ids look like price_1AbC…';
  return e;
}

/** Sends only what changed, so an audit row names exactly the fields an admin touched. */
function diff(plan: AdminPlanRow, d: Draft): UpdatePlanPayload {
  const out: UpdatePlanPayload = {};
  if (d.displayName.trim() !== plan.displayName) out.displayName = d.displayName.trim();
  const description = d.description.trim() || null;
  if (description !== plan.description) out.description = description;
  if (Number(d.monthly) !== plan.monthlyPriceUsd) out.monthlyPriceUsd = Number(d.monthly);
  if (Number(d.annual) !== plan.annualPriceUsd) out.annualPriceUsd = Number(d.annual);
  if (Number(d.seatLimit) !== plan.seatLimit) out.seatLimit = Number(d.seatLimit);
  if (Number(d.labTtlHours) !== plan.features.labTtlHours) out.labTtlHours = Number(d.labTtlHours);
  if (Number(d.sortOrder) !== plan.sortOrder) out.sortOrder = Number(d.sortOrder);
  const sm = d.stripeMonthly.trim() || null;
  if (sm !== plan.stripePriceIdMonthly) out.stripePriceIdMonthly = sm;
  const sa = d.stripeAnnual.trim() || null;
  if (sa !== plan.stripePriceIdAnnual) out.stripePriceIdAnnual = sa;
  for (const { key } of FEATURE_FLAGS) {
    const k = key as BooleanFeature;
    if (d.flags[k] !== plan.features[k]) out[k] = d.flags[k];
  }
  if (d.isPublic !== plan.isPublic) out.isPublic = d.isPublic;
  if (d.isActive !== plan.isActive) out.isActive = d.isActive;
  return out;
}

function PlanForm({ plan, onClose }: { plan: AdminPlanRow; onClose: () => void }) {
  const update = useUpdatePlan();
  const [draft, setDraft] = useState<Draft>(() => toDraft(plan));
  const [errors, setErrors] = useState<Errors>({});
  const isFree = plan.planType === 'free';
  const set = <K extends keyof Draft>(key: K, value: Draft[K]): void => {
    setDraft((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key as keyof Errors]: undefined }));
  };

  const submit = (): void => {
    const found = validate(plan, draft);
    setErrors(found);
    if (Object.keys(found).length > 0) {
      // The drawer scrolls: bring the first invalid field into view.
      requestAnimationFrame(() =>
        document.querySelector('[aria-invalid="true"]')?.scrollIntoView({ block: 'center' }),
      );
      return;
    }
    const payload = diff(plan, draft);
    if (Object.keys(payload).length === 0) {
      onClose();
      return;
    }
    update.mutate(
      { planType: plan.planType, payload },
      {
        onSuccess: () => {
          toast.success(`${draft.displayName.trim()} saved`);
          onClose();
        },
      },
    );
  };

  return (
    <div className="admin-billing__form">
      <Input
        label="Name"
        value={draft.displayName}
        error={errors.displayName}
        onChange={(e) => set('displayName', e.target.value)}
      />
      <Textarea
        label="Pricing page line"
        value={draft.description}
        maxLength={255}
        showCount
        rows={2}
        onChange={(e) => set('description', e.target.value)}
      />
      <Input
        label="Monthly price (USD)"
        inputMode="decimal"
        value={draft.monthly}
        readOnly={isFree}
        error={errors.monthly}
        onChange={(e) => set('monthly', e.target.value)}
      />
      <Input
        label="Annual price (USD)"
        inputMode="decimal"
        value={draft.annual}
        readOnly={isFree}
        hint="Cannot be more than twelve monthly payments."
        error={errors.annual}
        onChange={(e) => set('annual', e.target.value)}
      />
      <Input
        label="Organization seats"
        inputMode="numeric"
        value={draft.seatLimit}
        hint="0 means this tier is not an organization plan."
        error={errors.seatLimit}
        onChange={(e) => set('seatLimit', e.target.value)}
      />
      <Input
        label="Lab session length (hours)"
        inputMode="numeric"
        value={draft.labTtlHours}
        error={errors.labTtlHours}
        onChange={(e) => set('labTtlHours', e.target.value)}
      />
      <fieldset className="admin-billing__flags">
        <legend>Included</legend>
        {FEATURE_FLAGS.map(({ key, label }) => (
          <Switch
            key={key}
            label={label}
            checked={draft.flags[key as BooleanFeature]}
            onCheckedChange={(next) =>
              setDraft((prev) => ({ ...prev, flags: { ...prev.flags, [key]: next } }))
            }
          />
        ))}
      </fieldset>
      {isFree ? null : (
        <>
          <Input
            label="Stripe price id (monthly)"
            value={draft.stripeMonthly}
            error={errors.stripeMonthly}
            hint="Overrides the STRIPE_PRICE_ID environment variable when set."
            onChange={(e) => set('stripeMonthly', e.target.value)}
            placeholder="price_…"
          />
          <Input
            label="Stripe price id (annual)"
            value={draft.stripeAnnual}
            error={errors.stripeAnnual}
            onChange={(e) => set('stripeAnnual', e.target.value)}
            placeholder="price_…"
          />
        </>
      )}
      <Input
        label="Display order"
        inputMode="numeric"
        value={draft.sortOrder}
        error={errors.sortOrder}
        onChange={(e) => set('sortOrder', e.target.value)}
      />
      <Switch
        label="Shown on the pricing page"
        checked={draft.isPublic}
        onCheckedChange={(next) => set('isPublic', next)}
      />
      <Switch
        label="Available to subscribe"
        checked={draft.isActive}
        disabled={isFree || (plan.activeSubscriptions > 0 && plan.isActive)}
        onCheckedChange={(next) => set('isActive', next)}
      />
      {plan.activeSubscriptions > 0 ? (
        <InlineAlert tone="info">
          {plan.activeSubscriptions} active subscription{plan.activeSubscriptions === 1 ? '' : 's'}{' '}
          use this plan, so it cannot be switched off. Hide it from the pricing page instead.
        </InlineAlert>
      ) : null}
      <InlineAlert tone="info">
        A new price applies to new checkouts only. Existing subscriptions keep what they pay today
        because Stripe owns them.
      </InlineAlert>
      <div className="admin-billing__form-actions">
        <Button variant="ghost" size="sm" onClick={onClose} disabled={update.isPending}>
          Cancel
        </Button>
        <Button
          size="sm"
          onClick={submit}
          status={update.isPending ? 'loading' : 'idle'}
          statusLabels={{ loading: 'Saving…' }}
        >
          Save
        </Button>
      </div>
      {update.isError ? (
        <InlineAlert tone="error">
          {getErrorMessage(update.error, 'The plan was not saved. Try again.')}
        </InlineAlert>
      ) : null}
    </div>
  );
}

const money = (value: number): string => (value === 0 ? 'Free' : `$${value.toFixed(2)}`);

/** Platform admin: plan catalog (prices, seats, entitlements, Stripe ids, visibility). */
export function AdminPlansPage() {
  const plans = useAdminPlans();
  const update = useUpdatePlan();
  const [editing, setEditing] = useState<AdminPlanRow | null>(null);

  const columns: ReadonlyArray<DataTableColumn<AdminPlanRow>> = [
    {
      id: 'plan',
      header: 'Plan',
      sortValue: (row) => row.sortOrder,
      render: (row) => (
        <>
          <div className="font-medium text-card-foreground">{row.displayName}</div>
          <div className="text-xs text-muted">{row.description ?? row.planType}</div>
        </>
      ),
    },
    {
      id: 'monthly',
      header: 'Monthly',
      nowrap: true,
      align: 'end',
      sortValue: (row) => row.monthlyPriceUsd,
      render: (row) => money(row.monthlyPriceUsd),
    },
    {
      id: 'annual',
      header: 'Annual',
      nowrap: true,
      align: 'end',
      hideBelow: 'md',
      sortValue: (row) => row.annualPriceUsd,
      render: (row) => money(row.annualPriceUsd),
    },
    {
      id: 'seats',
      header: 'Seats',
      nowrap: true,
      align: 'end',
      hideBelow: 'lg',
      muted: true,
      sortValue: (row) => row.seatLimit,
      render: (row) => (row.seatLimit > 0 ? row.seatLimit : '-'),
    },
    {
      id: 'ttl',
      header: 'Lab hours',
      nowrap: true,
      align: 'end',
      hideBelow: 'lg',
      muted: true,
      sortValue: (row) => row.features.labTtlHours,
      render: (row) => `${row.features.labTtlHours} h`,
    },
    {
      id: 'subs',
      header: 'Subscribers',
      nowrap: true,
      align: 'end',
      hideBelow: 'md',
      muted: true,
      sortValue: (row) => row.activeSubscriptions,
      render: (row) => row.activeSubscriptions,
    },
    {
      id: 'public',
      header: 'On pricing page',
      sortValue: (row) => (row.isPublic ? 1 : 0),
      render: (row) => (
        <Switch
          hideLabel
          label={`On pricing page: ${row.displayName}`}
          checked={row.isPublic}
          status={
            update.variables?.planType === row.planType &&
            update.variables.payload.isPublic !== undefined
              ? mutationStatus(update)
              : 'idle'
          }
          onCheckedChange={(next) =>
            update.mutate({ planType: row.planType, payload: { isPublic: next } })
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
        <IconButton icon="edit" label={`Edit ${row.displayName}`} onClick={() => setEditing(row)} />
      ),
    },
  ];

  return (
    <NotionPage>
      <NotionTitle icon="layers" title="Plans" />
      {plans.isLoading ? (
        <BlockSkeleton rows={4} />
      ) : plans.isError ? (
        <ErrorState error={plans.error} onRetry={() => void plans.refetch()} />
      ) : (
        <DataTable
          label="Plans"
          rows={plans.data ?? []}
          rowKey={(row) => row.planType}
          columns={columns}
        />
      )}
      {update.isError && update.variables?.payload.isPublic !== undefined ? (
        <InlineAlert tone="error">
          {getErrorMessage(update.error, 'The change was not saved. Try again.')}
        </InlineAlert>
      ) : null}
      {editing ? (
        <Drawer open title={`Edit ${editing.displayName}`} onClose={() => setEditing(null)}>
          <PlanForm key={editing.planType} plan={editing} onClose={() => setEditing(null)} />
        </Drawer>
      ) : null}
    </NotionPage>
  );
}

export default AdminPlansPage;
