import { useState } from 'react';
import { Button, Icon, Input, type ButtonStatus } from '@/shared/components';
import { useValidateCoupon } from '../hooks/useCheckout';
import type { CouponValidation } from '@/features/billing';
import type { BillingCycle, PlanTier } from '../types';
import './coupon-input.css';

interface CouponInputProps {
  planType: PlanTier['planType'];
  billingCycle: BillingCycle;
  onValidated: (validation: CouponValidation | null, code: string | null) => void;
}

/** SCR-F9-01: promo code entry with inline validation (BIL-05). */
export function CouponInput({ planType, billingCycle, onValidated }: CouponInputProps) {
  const [code, setCode] = useState('');
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [applyStatus, setApplyStatus] = useState<ButtonStatus>('idle');
  const validate = useValidateCoupon();

  const apply = (): void => {
    const trimmed = code.trim();
    if (!trimmed) {
      setFieldError('Enter a promo code, or skip this step.');
      return;
    }
    setFieldError(null);
    setApplyStatus('loading');
    validate.mutate(
      { code: trimmed, planType, billingCycle },
      {
        onSuccess: (result) => {
          setApplyStatus('success');
          onValidated(result, trimmed);
        },
        onError: (error) => {
          setApplyStatus('error');
          const reason = error instanceof Error && error.message ? error.message : null;
          setFieldError(
            reason
              ? `${reason.replace(/\.$/, '')}. Check the code and apply it again, or continue without it.`
              : 'This promo code could not be applied. Check the code and try again.',
          );
          onValidated(null, null);
        },
      },
    );
  };

  return (
    <div className="coupon-input">
      <div className="coupon-input__row">
        <Input
          className="coupon-input__field"
          value={code}
          placeholder="Promo code"
          aria-label="Promo code"
          error={fieldError ?? undefined}
          onChange={(e) => {
            setCode(e.target.value);
            setFieldError(null);
            setApplyStatus('idle');
            onValidated(null, null);
          }}
        />
        <Button
          variant="secondary"
          className="coupon-input__apply"
          onClick={apply}
          status={applyStatus}
          statusLabels={{ loading: 'Applying…', success: 'Applied', error: 'Not applied' }}
          onStatusSettled={() => setApplyStatus('idle')}
        >
          Apply
        </Button>
      </div>
      {validate.isSuccess && applyStatus !== 'error' ? (
        <p className="coupon-input__message coupon-input__message--ok">
          <Icon name="check-circle" size={16} />
          {validate.data.discountType === 'percentage'
            ? `${validate.data.discountValue}% off applied`
            : `$${validate.data.discountAmount.toFixed(2)} off applied`}
        </p>
      ) : null}
    </div>
  );
}

export default CouponInput;
