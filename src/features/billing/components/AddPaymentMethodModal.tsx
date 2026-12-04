import { PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { useState } from 'react';
import { Button, InlineAlert, Modal, type ButtonStatus } from '@/shared/components';
import { StripeElementsWrapper } from '@/features/pricing';
import { useAddPaymentMethod } from '../hooks/useBilling';
import './add-payment-method.css';

function AddCardForm({ onDone }: { onDone: () => void }) {
  const [status, setStatus] = useState<ButtonStatus>('idle');
  const [error, setError] = useState<string | null>(null);
  const add = useAddPaymentMethod();
  const stripe = useStripe();
  const elements = useElements();

  const fail = (reason: string | undefined): void => {
    setStatus('error');
    const base = reason ? reason.replace(/\.$/, '') : 'The card could not be saved';
    setError(`${base}. Check the card details and try again.`);
  };

  const submit = async (): Promise<void> => {
    if (status === 'loading' || !stripe || !elements) {
      return;
    }
    setError(null);
    setStatus('loading');
    try {
      const { error: stripeError, paymentMethod } = await stripe.createPaymentMethod({
        elements,
        params: { type: 'card' },
      });
      if (stripeError) {
        fail(stripeError.message);
        return;
      }
      await add.mutateAsync({
        stripePaymentMethodId: paymentMethod.id,
        methodType: 'credit_card',
      });
      setStatus('success');
    } catch (err) {
      fail(err instanceof Error ? err.message : undefined);
    }
  };

  return (
    <div className="add-payment-method__body">
      <div className="add-payment-method__card">
        <PaymentElement />
      </div>
      {error ? <InlineAlert tone="error">{error}</InlineAlert> : null}
      <Button
        size="md"
        status={status}
        statusLabels={{
          loading: 'Adding card…',
          success: 'Card added',
          error: "Couldn't add card",
        }}
        onStatusSettled={(settled) => {
          if (settled === 'success') {
            onDone();
          } else {
            setStatus('idle');
          }
        }}
        disabled={!stripe || !elements}
        onClick={() => void submit()}
      >
        Add card
      </Button>
    </div>
  );
}

/** SCR-F9-03: BIL-07 add a payment method via Stripe PaymentElement. */
export function AddPaymentMethodModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Add payment method">
      <StripeElementsWrapper>
        {(stripe) =>
          stripe ? (
            <AddCardForm onDone={onClose} />
          ) : (
            <p className="add-payment-method__hint">
              Card payments are unavailable right now. Try again later.
            </p>
          )
        }
      </StripeElementsWrapper>
    </Modal>
  );
}

export default AddPaymentMethodModal;
