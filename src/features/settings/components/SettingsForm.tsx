import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Checkbox, Input, InlineAlert, type ButtonStatus } from '@/shared/components';
import { precise } from '@/shared/validation';
import { useUpdateSettings } from '../hooks';
import type { AppSettings } from '../types';

const settingsSchema = z.object({
  organizationName: precise.requiredText('Organization name', { min: 2, max: 120 }),
  supportEmail: precise.email({ requiredMessage: 'Enter a support email' }),
  timezone: precise.requiredText('Timezone'),
  notificationsEnabled: z.boolean(),
});

type SettingsFormValues = z.infer<typeof settingsSchema>;

interface SettingsFormProps {
  settings: AppSettings;
}

export function SettingsForm({ settings }: SettingsFormProps) {
  const { mutate, isError, error } = useUpdateSettings();
  const [status, setStatus] = useState<ButtonStatus>('idle');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<SettingsFormValues>({
    resolver: zodResolver(settingsSchema),
    mode: 'onTouched',
    defaultValues: settings,
  });

  useEffect(() => {
    reset(settings);
  }, [settings, reset]);

  const onSubmit = (values: SettingsFormValues) => {
    setStatus('loading');
    mutate(values, {
      onSuccess: () => setStatus('success'),
      onError: () => setStatus('error'),
    });
  };

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="space-y-4 rounded-lg border border-border bg-card p-6"
      noValidate
    >
      <Input
        label="Organization name"
        error={errors.organizationName?.message}
        {...register('organizationName')}
      />
      <Input
        label="Support email"
        type="email"
        error={errors.supportEmail?.message}
        {...register('supportEmail')}
      />
      <Input label="Timezone" error={errors.timezone?.message} {...register('timezone')} />

      <Checkbox label="Enable email notifications" {...register('notificationsEnabled')} />

      {isError && status === 'error' ? (
        <InlineAlert tone="error" title="Settings not saved">
          {error.message} Your changes are still in the form, so you can correct them and save
          again.
        </InlineAlert>
      ) : null}

      <Button
        type="submit"
        status={status}
        statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
        onStatusSettled={() => setStatus('idle')}
        disabled={!isDirty && status === 'idle'}
      >
        Save changes
      </Button>
    </form>
  );
}
