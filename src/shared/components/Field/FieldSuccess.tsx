import { Icon } from '@/shared/components/Icon';

/** Subtle check shown inside a field that was invalid and just became valid. */
export function FieldSuccess({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <span className="field-success" aria-hidden="true">
      <Icon name="check-circle" size={16} filled />
    </span>
  );
}
