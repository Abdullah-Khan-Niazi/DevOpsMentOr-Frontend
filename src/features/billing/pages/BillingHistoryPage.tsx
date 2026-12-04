import { useState } from 'react';
import {
  EmptyState,
  ErrorState,
  Icon,
  InlineAlert,
  PageHeader,
  Pagination,
  Button,
  type ButtonStatus,
  type IconName,
} from '@/shared/components';
import { BillingHistorySkeleton } from './BillingHistorySkeleton';
import { useInvoiceDownload, useOrders } from '../hooks/useBilling';
import { ROUTES } from '@/shared/constants';
import type { OrderStatus } from '../types';
import './history.css';
import { safeHttpUrl } from '@/shared/utils';

const ORDER_STATUS: Record<OrderStatus, { label: string; icon: IconName }> = {
  pending: { label: 'Pending', icon: 'pending' },
  paid: { label: 'Paid', icon: 'check-circle' },
  failed: { label: 'Failed', icon: 'error' },
  refunded: { label: 'Refunded', icon: 'undo' },
  cancelled: { label: 'Cancelled', icon: 'x-circle' },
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

function InvoiceDownloadButton({
  invoiceId,
  onFailed,
}: {
  invoiceId: number;
  onFailed: (message: string) => void;
}) {
  const download = useInvoiceDownload();
  const [status, setStatus] = useState<ButtonStatus>('idle');

  return (
    <Button
      variant="ghost"
      size="sm"
      status={status}
      statusLabels={{ loading: 'Preparing…', error: "Couldn't download" }}
      onStatusSettled={() => setStatus('idle')}
      onClick={() => {
        setStatus('loading');
        download.mutate(invoiceId, {
          onSuccess: (url) => {
            const safe = safeHttpUrl(url);
            if (safe) {
              setStatus('idle');
              window.open(safe, '_blank', 'noopener,noreferrer');
            } else {
              setStatus('error');
              onFailed('The invoice link returned by the server is not valid. Try again later.');
            }
          },
          onError: (err) => {
            setStatus('error');
            onFailed(
              `The invoice could not be downloaded${err instanceof Error && err.message ? `: ${err.message.replace(/\.$/, '')}` : ''}. Try again.`,
            );
          },
        });
      }}
    >
      Download
    </Button>
  );
}

/** SCR-F9-04: order history (BIL-10) with per-row invoice download (BIL-12). */
export function BillingHistoryPage() {
  const [page, setPage] = useState(1);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const orders = useOrders(page, 20);
  const orderItems = orders.data?.items ?? [];

  if (orders.isLoading) return <BillingHistorySkeleton />;

  return (
    <div className="history-page">
      <PageHeader title="Billing History" backTo={ROUTES.BILLING} />

      {downloadError ? <InlineAlert tone="error">{downloadError}</InlineAlert> : null}

      {orders.isError ? (
        <ErrorState
          title="Could not load history"
          error={orders.error}
          onRetry={() => void orders.refetch()}
          retrying={orders.isRefetching}
        />
      ) : null}
      {!orders.isError && orderItems.length === 0 ? (
        <EmptyState title="No orders yet" icon="payments" />
      ) : null}

      {orderItems.length > 0 ? (
        <table className="history-page__table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Date</th>
              <th>Total</th>
              <th>Status</th>
              <th>Invoice</th>
            </tr>
          </thead>
          <tbody>
            {orderItems.map((order) => (
              <tr key={order.orderId}>
                <td>{order.orderNumber}</td>
                <td>{formatDate(order.createdAt)}</td>
                <td>{formatMoney(order.finalAmount, order.currency)}</td>
                <td>
                  <span className="history-page__status" data-status={order.status}>
                    <Icon name={ORDER_STATUS[order.status].icon} size={16} />
                    {ORDER_STATUS[order.status].label}
                  </span>
                </td>
                <td>
                  {order.invoiceId ? (
                    <InvoiceDownloadButton
                      invoiceId={order.invoiceId}
                      onFailed={setDownloadError}
                    />
                  ) : (
                    '-'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {orders.data && orders.data.total > orders.data.limit ? (
        <Pagination
          page={orders.data.page}
          pageSize={orders.data.limit}
          total={orders.data.total}
          totalPages={Math.ceil(orders.data.total / orders.data.limit)}
          onPageChange={setPage}
        />
      ) : null}
    </div>
  );
}

export default BillingHistoryPage;
