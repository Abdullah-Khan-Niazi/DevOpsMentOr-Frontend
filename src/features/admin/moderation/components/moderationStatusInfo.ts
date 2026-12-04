import type { IconName } from '@/shared/components';

// Status for a review, comment or report: a coloured icon plus visible text, never colour or
// an icon alone. Tones come from the design tokens in globals.css.

export type ModerationTone = 'pending' | 'reviewing' | 'positive' | 'muted';

export interface ModerationStatusInfo {
  icon: IconName;
  tone: ModerationTone;
  label: string;
}

export function reviewStatus(isApproved: boolean): ModerationStatusInfo {
  return isApproved
    ? { icon: 'check-circle', tone: 'positive', label: 'Approved' }
    : { icon: 'pending', tone: 'pending', label: 'Pending' };
}

export function commentStatus(isHidden: boolean): ModerationStatusInfo {
  return isHidden
    ? { icon: 'visibility-off', tone: 'muted', label: 'Hidden' }
    : { icon: 'visibility', tone: 'positive', label: 'Visible' };
}

const REPORT_STATUS: Record<
  'pending' | 'reviewing' | 'resolved' | 'dismissed',
  ModerationStatusInfo
> = {
  pending: { icon: 'pending', tone: 'pending', label: 'Pending' },
  reviewing: { icon: 'visibility', tone: 'reviewing', label: 'Reviewing' },
  resolved: { icon: 'check-circle', tone: 'positive', label: 'Resolved' },
  dismissed: { icon: 'x-circle', tone: 'muted', label: 'Dismissed' },
};

export function reportStatus(status: keyof typeof REPORT_STATUS): ModerationStatusInfo {
  return REPORT_STATUS[status];
}
