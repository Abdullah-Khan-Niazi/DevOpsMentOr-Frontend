import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  DatabaseView,
  Icon,
  toast,
  type ButtonStatus,
  type DatabaseColumn,
} from '@/shared/components';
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
  const [defaultStatus, setDefaultStatus] = useState<ButtonStatus>('idle');
  const setDefault = useSetDefaultPaymentMethod();
  const remove = useRemovePaymentMethod();

  return (
    <span className="inline-flex items-center justify-end gap-2">
      {!method.isDefault ? (
        <Button
          variant="ghost"
          size="sm"
          status={defaultStatus}
          statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
          onStatusSettled={() => setDefaultStatus('idle')}
          disabled={remove.isPending}
          onClick={() => {
            setDefaultStatus('loading');
            setDefault.mutate(method.paymentMethodId, {
              onSuccess: () => setDefaultStatus('success'),
              onError: (err) => {
                setDefaultStatus('error');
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
        statusLabels={{ loading: 'Removing…', success: 'Removed', error: "Couldn't remove" }}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() =>
          remove.mutateAsync(method.paymentMethodId).then(() => {
            setConfirmOpen(false);
          })
        }
        onError={(err) =>
          toast.error(failureMessage('The card was not removed', err, 'Try again.'))
        }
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
        <span className="inline-flex items-center gap-2 font-medium">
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
      render: (method) => <span className="text-muted">{formatDate(method.createdAt)}</span>,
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
