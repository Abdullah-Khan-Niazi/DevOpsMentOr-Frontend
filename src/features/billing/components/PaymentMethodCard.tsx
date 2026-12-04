import {
  Button,
  Card,
  ConfirmDialog,
  Icon,
  InlineAlert,
  type ButtonStatus,
} from '@/shared/components';
import { useState } from 'react';
import type { PaymentMethodDto } from '../types';
import { useRemovePaymentMethod, useSetDefaultPaymentMethod } from '../hooks/useBilling';
import './payment-method.css';

function formatType(method: PaymentMethodDto): string {
  if (method.methodType === 'paypal') {
    return method.paypalEmail ?? 'PayPal';
  }
  if (method.methodType === 'enterprise_invoice') {
    return 'Enterprise invoice';
  }
  const brand = method.cardBrand
    ? `${method.cardBrand[0].toUpperCase()}${method.cardBrand.slice(1)}`
    : 'Card';
  return `${brand} •••• ${method.last4Digits ?? '····'}`;
}

/** SCR-F9-04: one saved payment method with default/remove actions. */
export function PaymentMethodCard({ method }: { method: PaymentMethodDto }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [defaultStatus, setDefaultStatus] = useState<ButtonStatus>('idle');
  const [removeError, setRemoveError] = useState<string | null>(null);
  const setDefault = useSetDefaultPaymentMethod();
  const remove = useRemovePaymentMethod();

  const makeDefault = (): void => {
    setDefaultStatus('loading');
    setDefault.mutate(method.paymentMethodId, {
      onSuccess: () => setDefaultStatus('success'),
      onError: () => setDefaultStatus('error'),
    });
  };

  return (
    <Card className="payment-method">
      <div className="payment-method__row">
        <div className="payment-method__info">
          <span className="payment-method__label">{formatType(method)}</span>
          {method.isDefault ? (
            <span className="payment-method__default">
              <Icon name="check-circle" size={16} />
              Default
            </span>
          ) : null}
        </div>
        <div className="payment-method__actions">
          {!method.isDefault ? (
            <Button
              variant="ghost"
              size="sm"
              status={defaultStatus}
              statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
              onStatusSettled={() => setDefaultStatus('idle')}
              disabled={remove.isPending}
              onClick={makeDefault}
            >
              Set default
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" onClick={() => setConfirmOpen(true)}>
            Remove
          </Button>
        </div>
      </div>
      {setDefault.isError ? (
        <InlineAlert tone="error">
          This card could not be set as default. Try again, or check that the card is still valid.
        </InlineAlert>
      ) : null}
      {removeError ? <InlineAlert tone="error">{removeError}</InlineAlert> : null}
      <ConfirmDialog
        open={confirmOpen}
        tone="danger"
        title="Remove this payment method?"
        message="It will be removed from your account."
        consequence="Future charges will not use this card. A plan that depends on it may fail to renew."
        confirmLabel="Remove"
        statusLabels={{ loading: 'Removing…', success: 'Removed', error: "Couldn't remove" }}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          setRemoveError(null);
          return remove.mutateAsync(method.paymentMethodId).then(() => {
            setConfirmOpen(false);
          });
        }}
        onError={(err) =>
          setRemoveError(
            `The card was not removed${err instanceof Error && err.message ? `: ${err.message.replace(/\.$/, '')}` : ''}. Try again.`,
          )
        }
      />
    </Card>
  );
}

export default PaymentMethodCard;
