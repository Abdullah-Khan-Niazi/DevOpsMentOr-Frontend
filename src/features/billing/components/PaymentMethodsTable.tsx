import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  DatabaseView,
  Icon,
  toast,
  type DatabaseColumn,
} from '@/shared/components';
import { mutationStatus } from '@/shared/hooks';
import {
  usePaymentMethods,
  useRemovePaymentMethod,
  useSetDefaultPaymentMethod,
} from '../hooks/useBilling';
import type { PaymentMethodDto } from '../types';
import { AddPaymentMethodModal } from './AddPaymentMethodModal';
import { failureMessage, formatDate, formatPaymentMethod } from './billingFormat';

/** Set-default / remove actions for one saved payment method (BIL-08/09). */
function PaymentMethodActions({ method }: { method: PaymentMethodDto }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const setDefault = useSetDefaultPaymentMethod();
  const remove = useRemovePaymentMethod();

  return (
    <span className="inline-flex items-center justify-end gap-2">
      {!method.isDefault ? (
        <Button
          variant="ghost"
          size="sm"
          status={mutationStatus(setDefault)}
          statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
          onStatusSettled={() => setDefault.reset()}
          onClick={() => {
            // Optimistic: the Default marker moves at once and rolls back with this message on failure.
            setDefault.mutate(method.paymentMethodId, {
              onError: (err) => {
                toast.error(
                  failureMessage(
                    'This card could not be set as default',
                    err,
                    'Try again, or check that the card is still valid.',
                  ),
                );
              },
            });
          }}
        >
          Set default
        </Button>
      ) : null}
      <Button variant="ghost" size="sm" onClick={() => setConfirmOpen(true)}>
        Remove
      </Button>
      <ConfirmDialog
        open={confirmOpen}
        tone="danger"
        title="Remove this payment method?"
        message="It will be removed from your account."
        consequence="Future charges will not use this card. A plan that depends on it may fail to renew."
        confirmLabel="Remove"
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => {
          // Optimistic: the card leaves the list at once; a failure restores it with a toast.
          setConfirmOpen(false);
          remove.mutate(method.paymentMethodId, {
            onError: (err) =>
              toast.error(failureMessage('The card was not removed', err, 'Try again.')),
          });
        }}
      />
    </span>
  );
}

/** Saved payment methods of an individual learner (BIL-06..09). */
export function PaymentMethodsTable() {
  const [adding, setAdding] = useState(false);
  const { data, isLoading, isError, error, refetch } = usePaymentMethods();
  const methods = (data ?? []).filter((method) => method.isActive);

  const columns: DatabaseColumn<PaymentMethodDto>[] = [
    {
      id: 'method',
      header: 'Method',
      sortValue: (method) => formatPaymentMethod(method),
      render: (method) => (
        <span className="tnum inline-flex items-center gap-2 font-medium">
          <Icon name="card" size={18} />
          {formatPaymentMethod(method)}
        </span>
      ),
    },
    {
      id: 'default',
      header: 'Default',
      hideBelow: 'sm',
      sortValue: (method) => (method.isDefault ? 0 : 1),
      render: (method) =>
        method.isDefault ? (
          <span className="inline-flex items-center gap-1 text-success">
            <Icon name="check-circle" size={16} />
            Default
          </span>
        ) : (
          <span className="text-muted">-</span>
        ),
    },
    {
      id: 'added',
      header: 'Added',
      hideBelow: 'md',
      sortValue: (method) => new Date(method.createdAt).getTime(),
      render: (method) => <span className="tnum text-muted">{formatDate(method.createdAt)}</span>,
    },
    {
      id: 'actions',
      header: 'Actions',
      alignEnd: true,
      render: (method) => <PaymentMethodActions method={method} />,
    },
  ];

  return (
    <>
      <DatabaseView
        rows={methods}
        rowKey={(method) => method.paymentMethodId}
        columns={columns}
        loading={isLoading}
        error={
          isError
            ? error instanceof Error
              ? error.message
              : 'Could not load payment methods.'
            : null
        }
        onRetry={() => void refetch()}
        emptyTitle="No payment methods saved yet"
        emptyMessage="Add a card to pay for a plan or keep it renewing."
        addLabel="Add payment method"
        onAdd={() => setAdding(true)}
      />
      <AddPaymentMethodModal open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
