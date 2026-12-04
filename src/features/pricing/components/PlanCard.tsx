import { Card, Icon } from '@/shared/components';
import { useCountUp } from '@/shared/hooks';
import type { PlanTier } from '@/features/billing';
import type { BillingCycle } from '../types';
import './plan-card.css';

interface PlanCardProps {
  plan: PlanTier;
  billingCycle: BillingCycle;
  selected: boolean;
  /** Omit for a read-only card (anonymous visitors). */
  onSelect?: () => void;
}

function formatPrice(usd: number): string {
  if (usd === 0) {
    return '$0';
  }
  return `$${usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

/** SCR-F9-01: selectable plan tier card. The Card itself is the control (role button). */
export function PlanCard({ plan, billingCycle, selected, onSelect }: PlanCardProps) {
  const target = billingCycle === 'monthly' ? plan.monthlyPriceUsd : plan.annualPriceUsd;
  const shown = useCountUp(target) ?? target;
  const selectable = onSelect !== undefined;

  return (
    <Card
      interactive={selectable}
      selected={selected}
      className="plan-card"
      role={selectable ? 'button' : undefined}
      tabIndex={selectable ? 0 : undefined}
      aria-pressed={selectable ? selected : undefined}
      onClick={onSelect}
      onKeyDown={
        selectable
          ? (event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelect();
              }
            }
          : undefined
      }
    >
      <span className="plan-card__header">
        <span className="plan-card__name">{plan.displayName}</span>
        {selected ? (
          <span className="plan-card__selected">
            <Icon name="check-circle" filled size={16} />
            Selected
          </span>
        ) : null}
      </span>
      <span className="plan-card__price">
        {formatPrice(shown)}
        <span className="plan-card__cycle"> / {billingCycle === 'monthly' ? 'month' : 'year'}</span>
      </span>
      <ul className="plan-card__features">
        {plan.features.premiumLabsAccess ? <li>Premium lab access</li> : null}
        {plan.features.premiumCoursesAccess ? <li>Premium courses</li> : null}
        {plan.features.aiMentorAccess ? <li>AI Mentor access</li> : null}
        {plan.features.certificatesIncluded ? <li>Certificates included</li> : null}
        {plan.features.prioritySupport ? <li>Priority support</li> : null}
      </ul>
    </Card>
  );
}

export default PlanCard;
