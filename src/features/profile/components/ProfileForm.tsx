import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import {
  Button,
  Checkbox,
  Input,
  InlineAlert,
  Select,
  Textarea,
  type ButtonStatus,
} from '@/shared/components';
import { precise } from '@/shared/validation';
import { useCountries, useUpdateProfile } from '../hooks';
import type { PublicProfile } from '../types';

const profileSchema = z.object({
  fullName: precise.requiredText('Full name', { max: 120 }),
  displayName: precise.length({ max: 40 }),
  bio: precise.length({ max: 500 }),
  occupation: precise.length({ max: 60 }),
  company: precise.length({ max: 60 }),
  city: precise.length({ max: 60 }),
  countryId: z.string().optional(),
  website: precise.url(),
  githubUrl: precise.url(),
  linkedinUrl: precise.url(),
  twitterHandle: precise.length({ max: 30 }),
  discordUsername: precise.length({ max: 40 }),
  isPublic: z.boolean(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface ProfileFormProps {
  userId: number;
  initial: PublicProfile;
}

const EMPTY_FORM: ProfileFormValues = {
  fullName: '',
  displayName: '',
  bio: '',
  occupation: '',
  company: '',
  city: '',
  countryId: '',
  website: '',
  githubUrl: '',
  linkedinUrl: '',
  twitterHandle: '',
  discordUsername: '',
  isPublic: true,
};

function toFormValues(profile: PublicProfile): ProfileFormValues {
  return {
    fullName: profile.fullName ?? '',
    displayName: profile.displayName ?? '',
    bio: profile.bio ?? '',
    occupation: profile.occupation ?? '',
    company: profile.company ?? '',
    city: (profile as PublicProfile & { city?: string | null }).city ?? '',
    countryId: profile.country ? String(profile.country.countryId) : '',
    website: profile.website ?? '',
    githubUrl: profile.githubUrl ?? '',
    linkedinUrl: profile.linkedinUrl ?? '',
    twitterHandle: profile.twitterHandle ?? '',
    discordUsername: profile.discordUsername ?? '',
    isPublic: profile.isPublic,
  };
}

export function ProfileForm({ userId, initial }: ProfileFormProps) {
  const { mutate, isPending } = useUpdateProfile();
  const { data: countries } = useCountries();
  const [status, setStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    mode: 'onTouched',
    defaultValues: EMPTY_FORM,
  });

  useEffect(() => {
    reset(toFormValues(initial));
  }, [initial, reset]);

  const countryOptions = useMemo(
    () => [...(countries ?? [])].sort((a, b) => a.countryName.localeCompare(b.countryName)),
    [countries],
  );

  const onSubmit = (values: ProfileFormValues) => {
    setSaveError(null);
    setStatus('loading');
    mutate(
      {
        fullName: values.fullName,
        displayName: values.displayName || null,
        bio: values.bio || null,
        occupation: values.occupation || null,
        company: values.company || null,
        city: values.city || null,
        countryId: values.countryId ? Number(values.countryId) : null,
        website: values.website || null,
        githubUrl: values.githubUrl || null,
        linkedinUrl: values.linkedinUrl || null,
        twitterHandle: values.twitterHandle || null,
        discordUsername: values.discordUsername || null,
        isPublic: values.isPublic,
      },
      {
        onSuccess: () => setStatus('success'),
        onError: (error) => {
          setSaveError(
            error.statusCode
              ? `${error.message} (HTTP ${error.statusCode}). Your changes are still here, so you can try again.`
              : `${error.message} Your changes are still here, so you can try again.`,
          );
          setStatus('error');
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {saveError ? (
        <InlineAlert tone="error" title="Profile not saved">
          {saveError}
        </InlineAlert>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <Input label="Full name" error={errors.fullName?.message} {...register('fullName')} />
        <Input
          label="Display name"
          error={errors.displayName?.message}
          {...register('displayName')}
        />
      </div>

      <Textarea
        id="bio"
        label="Bio"
        rows={3}
        hint="Short introduction, up to 500 characters."
        showCount
        softMaxLength={500}
        error={errors.bio?.message}
        {...register('bio')}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Input label="Occupation" error={errors.occupation?.message} {...register('occupation')} />
        <Input label="Company" error={errors.company?.message} {...register('company')} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Input label="City" error={errors.city?.message} {...register('city')} />

        <Select
          id="countryId"
          label="Country"
          placeholder="Select a country"
          options={countryOptions.map((c) => ({
            value: String(c.countryId),
            label: c.countryName,
          }))}
          {...register('countryId')}
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Input
          label="Website"
          type="url"
          placeholder="https://example.com"
          error={errors.website?.message}
          {...register('website')}
        />
        <Input
          label="GitHub URL"
          type="url"
          placeholder="https://github.com/your-name"
          error={errors.githubUrl?.message}
          {...register('githubUrl')}
        />
        <Input
          label="LinkedIn URL"
          type="url"
          placeholder="https://linkedin.com/in/your-name"
          error={errors.linkedinUrl?.message}
          {...register('linkedinUrl')}
        />
        <Input
          label="Twitter handle"
          error={errors.twitterHandle?.message}
          {...register('twitterHandle')}
        />
      </div>

      <Input
        label="Discord username"
        error={errors.discordUsername?.message}
        {...register('discordUsername')}
      />

      <Checkbox label="Make my profile public" {...register('isPublic')} />

      <Button
        type="submit"
        status={status}
        statusLabels={{ loading: 'Saving…', success: 'Saved', error: "Couldn't save" }}
        onStatusSettled={() => setStatus('idle')}
        disabled={(!isDirty && status === 'idle') || userId === 0 || isPending}
      >
        Save profile
      </Button>
    </form>
  );
}

export default ProfileForm;
