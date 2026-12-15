import { Button, type ButtonProps } from '@/shared/components/Button';

export interface RetryButtonProps extends Omit<
  ButtonProps,
  'children' | 'status' | 'statusLabels' | 'onClick' | 'iconName'
> {
  onRetry: () => void | Promise<unknown>;
  /** The retry request is running (for example `query.isFetching`). */
  retrying?: boolean;
  label?: string;
}

/** "Try again" button: refresh icon, loader + "Retrying…" text swap while the request runs. */
export function RetryButton({
  onRetry,
  retrying = false,
  label = 'Try again',
  variant = 'secondary',
  ...rest
}: RetryButtonProps) {
  return (
    <Button
      {...rest}
      variant={variant}
      iconName="refresh"
      status={retrying ? 'loading' : 'idle'}
      statusLabels={{ loading: 'Retrying…' }}
      onClick={() => void onRetry()}
    >
      {label}
    </Button>
  );
}
