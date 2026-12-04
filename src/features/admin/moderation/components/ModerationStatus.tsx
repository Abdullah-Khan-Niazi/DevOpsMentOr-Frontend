import { Icon } from '@/shared/components';
import { type ModerationStatusInfo, type ModerationTone } from './moderationStatusInfo';

const TONE_CLASS: Record<ModerationTone, string> = {
  pending: 'text-warning',
  reviewing: 'text-accent',
  positive: 'text-success',
  muted: 'text-muted',
};

export function ModerationStatus({ icon, tone, label }: ModerationStatusInfo) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-medium ${TONE_CLASS[tone]}`}
    >
      <Icon name={icon} size={16} />
      {label}
    </span>
  );
}
