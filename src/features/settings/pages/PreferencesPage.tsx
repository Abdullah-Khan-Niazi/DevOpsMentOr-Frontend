import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Button,
  Card,
  ErrorState,
  InlineAlert,
  LoadingState,
  PageHeader,
  RadioGroup,
  Select,
  type ButtonStatus,
} from '@/shared/components';
import { precise } from '@/shared/validation';
import { useMySettings, useUpdateMySettings } from '../hooks';
import type { UserSetting } from '../types';

const preferencesSchema = z.object({
  theme: z.enum(['light', 'dark']),
  timezone: precise.requiredText('Timezone'),
  notify_email: z.enum(['true', 'false']),
});

type PreferencesValues = z.infer<typeof preferencesSchema>;

const DEFAULTS: PreferencesValues = {
  theme: 'light',
  timezone: 'UTC',
  notify_email: 'true',
};

const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Africa/Cairo',
  'Africa/Lagos',
  'Asia/Dubai',
  'Asia/Karachi',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
] as const;

function toForm(preferences: UserSetting[]): PreferencesValues {
  const map = new Map(preferences.map((p) => [p.settingKey, String(p.settingValue)]));
  return {
    theme: map.get('theme') === 'dark' ? 'dark' : 'light',
    timezone: map.get('timezone') || 'UTC',
    notify_email: map.get('notify_email') === 'false' ? 'false' : 'true',
  };
}

export function PreferencesPage() {
  const { data, isLoading, isError, error, refetch, isRefetching } = useMySettings();
  const { mutate } = useUpdateMySettings();
  const [status, setStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<PreferencesValues>({
    resolver: zodResolver(preferencesSchema),
    mode: 'onTouched',
    defaultValues: DEFAULTS,
  });

  const preferences = useMemo(() => (data ?? []).filter((p) => p.settingKey in DEFAULTS), [data]);

  useEffect(() => {
    if (preferences) {
      reset(toForm(preferences));
    }
  }, [preferences, reset]);

  const onSubmit = (values: PreferencesValues) => {
    setSaveError(null);
    setStatus('loading');
    mutate(
      {
        settings: [
          { key: 'theme', value: values.theme },
          { key: 'timezone', value: values.timezone },
          { key: 'notify_email', value: String(values.notify_email === 'true') },
        ],
      },
      {
        onSuccess: () => setStatus('success'),
        onError: (error) => {
          setSaveError(
            `${error.message}${error.statusCode ? ` (HTTP ${error.statusCode})` : ''}. Your choices are still selected, so you can save again.`,
          );
          setStatus('error');
        },
      },
    );
  };

  if (isLoading) return <LoadingState label="Loading preferences" />;

  return (
    <div>
      <PageHeader title="Preferences" />

      {isError ? (
        <ErrorState
          title="Unable to load preferences"
          error={error}
          onRetry={() => void refetch()}
          retrying={isRefetching}
        />
      ) : (
        <Card>
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            {saveError ? (
              <InlineAlert tone="error" title="Preferences not saved">
                {saveError}
              </InlineAlert>
            ) : null}

            <Controller
              name="theme"
              control={control}
              render={({ field }) => (
                <RadioGroup
                  name={field.name}
                  label="Theme"
                  direction="row"
                  options={[
                    { value: 'light', label: 'Light' },
                    { value: 'dark', label: 'Dark' },
                  ]}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />

            <Select
              label="Timezone"
              options={TIMEZONES.map((tz) => ({ value: tz, label: tz }))}
              error={errors.timezone?.message}
              {...register('timezone')}
            />

            <Controller
              name="notify_email"
              control={control}
              render={({ field }) => (
                <RadioGroup
                  name={field.name}
                  label="Email notifications"
                  options={[
                    { value: 'true', label: 'Enabled' },
                    { value: 'false', label: 'Disabled' },
                  ]}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />

            <Button
              type="submit"
              status={status}
              statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
              onStatusSettled={() => setStatus('idle')}
              disabled={!isDirty && status === 'idle'}
            >
              Save preferences
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}

export default PreferencesPage;
