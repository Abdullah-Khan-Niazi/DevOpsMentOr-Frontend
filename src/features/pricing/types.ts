import type { BillingCycle, CreateSubscriptionPayload, PlanTier } from '@/features/billing';

export interface CheckoutState {
  plan: PlanTier;
  billingCycle: BillingCycle;
  couponCode: string | null;
  couponDiscount: number;
  finalPrice: number;
}

export function computeCheckout(
  plan: PlanTier,
  billingCycle: BillingCycle,
  discountAmount = 0,
): number {
  const base = billingCycle === 'monthly' ? plan.monthlyPriceUsd : plan.annualPriceUsd;
  return Math.max(0, base - discountAmount);
}

export type { BillingCycle, CreateSubscriptionPayload, PlanTier };

/** A plan and billing cycle picked on the pricing page, handed to the checkout form. */
export interface CheckoutPreset {
  planType: Exclude<PlanTier['planType'], 'free'>;
  billingCycle: BillingCycle;
}

/**
 * Short plan name for button labels ("Choose Premium", "Subscribe to Student"): the brand prefix
 * is dropped because the button already sits on the product's own pricing page.
 */
export function planShortName(plan: Pick<PlanTier, 'displayName'>): string {
  return plan.displayName.replace(/^DevOps\s*Mentor\s+/i, '').trim() || plan.displayName;
}
