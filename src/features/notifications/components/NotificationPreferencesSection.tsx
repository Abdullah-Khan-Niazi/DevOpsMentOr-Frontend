import '../styles/notifications.css';
import { useState } from 'react';
import {
  Checkbox,
  EmptyState,
  ErrorState,
  InlineAlert,
  LoadingState,
  SaveStatus,
} from '@/shared/components';
import { mutationStatus } from '@/shared/hooks';

import { asApiError, describeAuthFailure } from '@/shared/utils';
import {
  useNotificationPreferences,
  useUpdateNotificationPreference,
} from '../hooks/useNotifications';
import type { NotificationPreferenceDto, NotificationType } from '../types';

// SCR-F8-02: per-channel preference switches for every notification type.
// Validation rule: at least one channel must stay enabled per type - the
// save is blocked client-side and the backend enforces the same rule.

const CHANNELS = ['emailEnabled', 'pushEnabled', 'inAppEnabled'] as const;
type Channel = (typeof CHANNELS)[number];

const CHANNEL_LABELS: Record<Channel, string> = {
  emailEnabled: 'Email',
  pushEnabled: 'Push',
  inAppEnabled: 'In-app',
};

/** 'team_invite' -> 'Team invite'. */
function typeLabel(type: NotificationType): string {
  const text = type.replace(/_/g, ' ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function NotificationPreferencesSection() {
  const { data, isLoading, isError, refetch, isRefetching } = useNotificationPreferences();
  const updatePreference = useUpdateNotificationPreference();
  const [rowError, setRowError] = useState<Record<string, string>>({});
  // Which type was saved last, so only that row shows the Saving… / Saved status.
  const [lastSaved, setLastSaved] = useState<NotificationType | null>(null);

  const rows = data ?? null;

  // Every toggle saves at once (optimistic): the checkbox flips immediately and is put back,
  // with the reason, if the server refuses. The last enabled channel cannot be switched off.
  const toggle = (preference: NotificationPreferenceDto, channel: Channel) => {
    const type = preference.type;
    const next = { ...preference, [channel]: !preference[channel] };
    if (!next.emailEnabled && !next.pushEnabled && !next.inAppEnabled) {
      setRowError((current) => ({
        ...current,
        [type]: 'Keep at least one channel (Email, Push or In-app) on for this type.',
      }));
      return;
    }
    setRowError((current) => {
      const rest = { ...current };
      delete rest[type];
      return rest;
    });
    setLastSaved(type);
    updatePreference.mutate(
      {
        type,
        emailEnabled: next.emailEnabled,
        pushEnabled: next.pushEnabled,
        inAppEnabled: next.inAppEnabled,
      },
      {
        onError: (error) =>
          setRowError((current) => ({
            ...current,
            [type]: describeAuthFailure(asApiError(error), 'save this preference'),
          })),
      },
    );
  };

  if (isError) {
    return (
      <ErrorState
        title="Could not load preferences"
        message="Please try again later."
        onRetry={() => void refetch()}
        retrying={isRefetching}
      />
    );
  }
  if (isLoading || !rows) {
    return <LoadingState label="Loading notification preferences" />;
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title="No notification types to configure"
        message="Notification channels will appear here as soon as your account can receive them."
      />
    );
  }

  return (
    <div className="preferences-page">
      <div className="preferences-page__list stagger">
        {rows.map((preference) => (
          <section data-settings-block key={preference.type} className="preferences-page__row">
            <div className="preferences-page__row-head">
              <h3 className="preferences-page__type">{typeLabel(preference.type)}</h3>
              <SaveStatus
                status={lastSaved === preference.type ? mutationStatus(updatePreference) : 'idle'}
              />
            </div>
            <div className="preferences-page__channels">
              {CHANNELS.map((channel) => (
                <Checkbox
                  key={channel}
                  label={CHANNEL_LABELS[channel]}
                  checked={preference[channel]}
                  onChange={() => toggle(preference, channel)}
                />
              ))}
            </div>
            {rowError[preference.type] ? (
              <InlineAlert tone="error" title="Preference not saved">
                {rowError[preference.type]}
              </InlineAlert>
            ) : null}
          </section>
        ))}
      </div>
    </div>
  );
}

export default NotificationPreferencesSection;
