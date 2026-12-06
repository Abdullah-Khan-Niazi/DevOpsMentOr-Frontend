import type { IconName } from '@/shared/components';
import type { OrderStatus, PaymentMethodDto, PlanType } from '../types';

export const ORDER_STATUS: Record<
  OrderStatus,
  { label: string; icon: IconName; className?: string }
> = {
  pending: { label: 'Pending', icon: 'pending' },
  paid: { label: 'Paid', icon: 'check-circle', className: 'text-success' },
  failed: { label: 'Failed', icon: 'error', className: 'text-error' },
  refunded: { label: 'Refunded', icon: 'undo' },
  cancelled: { label: 'Cancelled', icon: 'x-circle' },
};

export const PLAN_LABELS: Record<PlanType, string> = {
  free: 'Free',
  premium: 'Premium',
  enterprise: 'Enterprise',
  student: 'Student',
};

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '-';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatMoney(value: number, currency: string): string {
  return `${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

export function formatMonthlyPrice(usd: number): string {
  if (usd === 0) return 'Free';
  return `$${usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / month`;
}

export function formatPaymentMethod(method: PaymentMethodDto): string {
  if (method.methodType === 'paypal') return method.paypalEmail ?? 'PayPal';
  if (method.methodType === 'enterprise_invoice') return 'Enterprise invoice';
  const brand = method.cardBrand
    ? `${method.cardBrand[0].toUpperCase()}${method.cardBrand.slice(1)}`
    : 'Card';
  return `${brand} •••• ${method.last4Digits ?? '····'}`;
}

/** Message for a failed mutation, keeping the server's reason when there is one. */
export function failureMessage(prefix: string, err: unknown, next: string): string {
  const reason = err instanceof Error && err.message ? `: ${err.message.replace(/\.$/, '')}` : '';
  return `${prefix}${reason}. ${next}`;
}
