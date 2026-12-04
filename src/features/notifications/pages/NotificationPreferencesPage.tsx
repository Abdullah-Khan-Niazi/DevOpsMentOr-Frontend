import '../styles/notifications.css';
import { useMemo, useState } from 'react';
import {
  Button,
  Card,
  Checkbox,
  ErrorState,
  InlineAlert,
  LoadingState,
  PageHeader,
  type ButtonStatus,
} from '@/shared/components';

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

function channelKey(type: NotificationType, channel: Channel): string {
  return `${type}:${channel}`;
}

export function NotificationPreferencesPage() {
  const { data, isLoading, isError, refetch, isRefetching } = useNotificationPreferences();
  const updatePreference = useUpdateNotificationPreference();
  const [overrides, setOverrides] = useState<Record<string, boolean>>({});
  const [rowStatus, setRowStatus] = useState<Record<string, ButtonStatus>>({});
  const [rowError, setRowError] = useState<Record<string, string>>({});

  const rows = useMemo(() => {
    if (!data) return null;
    return data.map((preference) => {
      const overridden = CHANNELS.some(
        (channel) => overrides[channelKey(preference.type, channel)] !== undefined,
      );
      const valueFor = (channel: Channel) =>
        overrides[channelKey(preference.type, channel)] ?? preference[channel];
      return {
        preference,
        dirty: overridden,
        emailEnabled: valueFor('emailEnabled'),
        pushEnabled: valueFor('pushEnabled'),
        inAppEnabled: valueFor('inAppEnabled'),
      };
    });
  }, [data, overrides]);

  const toggle = (type: NotificationType, channel: Channel) => {
    setOverrides((current) => {
      const key = channelKey(type, channel);
      const base = data?.find((preference) => preference.type === type);
      const baseValue = base ? base[channel] : false;
      const currentValue = current[key] ?? baseValue;
      return { ...current, [key]: !currentValue };
    });
  };

  const saveRow = (preference: NotificationPreferenceDto) => {
    const row = rows?.find((entry) => entry.preference.type === preference.type);
    if (!row) return;
    const type = preference.type;
    if (!row.emailEnabled && !row.pushEnabled && !row.inAppEnabled) {
      setRowError((current) => ({
        ...current,
        [type]:
          'Turn on at least one channel (Email, Push or In-app) for this type, then save again.',
      }));
      return;
    }
    setRowError((current) => {
      const next = { ...current };
      delete next[type];
      return next;
    });
    setRowStatus((current) => ({ ...current, [type]: 'loading' }));
    updatePreference.mutate(
      {
        type: preference.type,
        emailEnabled: row.emailEnabled,
        pushEnabled: row.pushEnabled,
        inAppEnabled: row.inAppEnabled,
      },
      {
        onSuccess: () => {
          setRowStatus((current) => ({ ...current, [type]: 'success' }));
          setOverrides((current) => {
            const next = { ...current };
            for (const channel of CHANNELS) {
              delete next[channelKey(preference.type, channel)];
            }
            return next;
          });
        },
        onError: (error) => {
          setRowStatus((current) => ({ ...current, [type]: 'error' }));
          setRowError((current) => ({
            ...current,
            [type]: describeAuthFailure(asApiError(error), 'save this preference'),
          }));
        },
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

  return (
    <div className="preferences-page">
      <PageHeader title="Notification preferences" />

      <div className="preferences-page__list enter-stagger">
        {rows.map(({ preference, dirty, emailEnabled, pushEnabled, inAppEnabled }) => (
          <Card key={preference.type} className="preferences-page__row">
            <div className="preferences-page__row-head">
              <h3 className="preferences-page__type">{preference.type}</h3>
              {dirty ? <span className="preferences-page__dirty">Unsaved</span> : null}
            </div>
            <div className="preferences-page__channels">
              <Checkbox
                label={CHANNEL_LABELS.emailEnabled}
                checked={emailEnabled}
                onChange={() => toggle(preference.type, 'emailEnabled')}
              />
              <Checkbox
                label={CHANNEL_LABELS.pushEnabled}
                checked={pushEnabled}
                onChange={() => toggle(preference.type, 'pushEnabled')}
              />
              <Checkbox
                label={CHANNEL_LABELS.inAppEnabled}
                checked={inAppEnabled}
                onChange={() => toggle(preference.type, 'inAppEnabled')}
              />
            </div>
            {rowError[preference.type] ? (
              <InlineAlert tone="error" title="Preference not saved">
                {rowError[preference.type]}
              </InlineAlert>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              status={rowStatus[preference.type] ?? 'idle'}
              statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
              onStatusSettled={() =>
                setRowStatus((current) => ({ ...current, [preference.type]: 'idle' }))
              }
              disabled={!dirty && (rowStatus[preference.type] ?? 'idle') === 'idle'}
              onClick={() => saveRow(preference)}
            >
              Save
            </Button>
          </Card>
        ))}
      </div>
    </div>
  );
}

export default NotificationPreferencesPage;
