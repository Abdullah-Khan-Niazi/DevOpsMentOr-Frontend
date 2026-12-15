import {
  BlockSkeleton,
  DataTable,
  EmptyState,
  ErrorState,
  Icon,
  IconButton,
  Pagination,
  toast,
  type DataTableColumn,
} from '@/shared/components';
import { mutationStatus } from '@/shared/hooks';
import { safeHttpUrl } from '@/shared/utils';
import { useInvoiceDownload, useOrgInvoiceDownload } from '../hooks/useBilling';
import type { OrderDto } from '../types';
import { ORDER_STATUS, failureMessage, formatDate, formatMoney } from './billingFormat';

type InvoiceScope = 'own' | 'org';

function InvoiceDownloadButton({
  invoiceId,
  orderNumber,
  scope,
}: {
  invoiceId: number;
  orderNumber: string;
  scope: InvoiceScope;
}) {
  const own = useInvoiceDownload();
  const org = useOrgInvoiceDownload();
  const download = scope === 'org' ? org : own;

  return (
    <IconButton
      icon="download"
      label={`Download invoice for ${orderNumber}`}
      status={mutationStatus(download)}
      statusLabel="Preparing invoice"
      onClick={() => {
        download.mutate(invoiceId, {
          onSuccess: (url) => {
            const safe = safeHttpUrl(url);
            if (safe) window.open(safe, '_blank', 'noopener,noreferrer');
            else
              toast.error('The invoice link returned by the server is not valid. Try again later.');
          },
          onError: (err) =>
            toast.error(failureMessage('The invoice could not be downloaded', err, 'Try again.')),
        });
      }}
    />
  );
}

export interface OrderHistoryTableProps {
  label: string;
  data: { items: OrderDto[]; total: number; page: number; pageSize: number } | undefined;
  loading: boolean;
  busy?: boolean;
  error?: unknown;
  onRetry?: () => void;
  retrying?: boolean;
  onPageChange: (page: number) => void;
  /** Which download endpoint serves the invoice: the caller's own orders or the org's. */
  scope: InvoiceScope;
  emptyTitle: string;
  emptyMessage?: string;
}

/** Orders with per-row invoice download (BIL-10/12 for learners, BIL-23/24 for org admins). */
export function OrderHistoryTable({
  label,
  data,
  loading,
  busy = false,
  error,
  onRetry,
  retrying,
  onPageChange,
  scope,
  emptyTitle,
  emptyMessage,
}: OrderHistoryTableProps) {
  const columns: DataTableColumn<OrderDto>[] = [
    {
      id: 'order',
      header: 'Order',
      className: 'tnum font-mono text-sm font-medium',
      sortValue: (order) => order.orderNumber,
      render: (order) => order.orderNumber,
    },
    {
      id: 'date',
      header: 'Date',
      hideBelow: 'sm',
      nowrap: true,
      muted: true,
      className: 'tnum',
      sortValue: (order) => new Date(order.createdAt).getTime(),
      render: (order) => formatDate(order.createdAt),
    },
    {
      id: 'invoice-number',
      header: 'Invoice',
      hideBelow: 'lg',
      muted: true,
      className: 'tnum font-mono text-sm',
      render: (order) => order.invoiceNumber ?? '-',
    },
    {
      id: 'total',
      header: 'Total',
      align: 'end',
      nowrap: true,
      className: 'tnum',
      sortValue: (order) => order.finalAmount,
      render: (order) => formatMoney(order.finalAmount, order.currency),
    },
    {
      id: 'status',
      header: 'Status',
      hideBelow: 'md',
      nowrap: true,
      sortValue: (order) => order.status,
      render: (order) => {
        const status = ORDER_STATUS[order.status];
        return (
          <span className={`inline-flex items-center gap-1 ${status.className ?? ''}`}>
            <Icon name={status.icon} size={16} />
            {status.label}
          </span>
        );
      },
    },
    {
      id: 'download',
      header: 'Download invoice',
      srOnlyHeader: true,
      align: 'end',
      render: (order) =>
        order.invoiceId ? (
          <InvoiceDownloadButton
            invoiceId={order.invoiceId}
            orderNumber={order.orderNumber}
            scope={scope}
          />
        ) : null,
    },
  ];

  if (loading) return <BlockSkeleton rows={4} />;
  if (error) {
    return (
      <ErrorState
        compact
        title="Could not load the order history"
        error={error}
        onRetry={onRetry}
        retrying={retrying}
      />
    );
  }
  if (!data || data.items.length === 0) {
    return <EmptyState title={emptyTitle} message={emptyMessage} icon="payments" />;
  }

  return (
    <div className="grid gap-3">
      <DataTable
        label={label}
        rows={data.items}
        rowKey={(order) => order.orderId}
        columns={columns}
        busy={busy}
      />
      <Pagination
        page={data.page}
        pageSize={data.pageSize}
        total={data.total}
        totalPages={Math.max(1, Math.ceil(data.total / data.pageSize))}
        onPageChange={onPageChange}
        isLoading={busy}
      />
    </div>
  );
}
