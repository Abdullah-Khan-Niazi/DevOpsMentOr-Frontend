import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button, Input, type ButtonStatus } from '@/shared/components';
import { precise } from '@/shared/validation';

const inviteSchema = z.object({
  email: precise.email(),
  fullName: precise.requiredText('Full name', { max: 100 }),
});

type InviteFormValues = z.infer<typeof inviteSchema>;

interface AdminInviteFormProps {
  status: ButtonStatus;
  onStatusSettled: () => void;
  onSubmit: (values: InviteFormValues) => void;
}

export function AdminInviteForm({ status, onStatusSettled, onSubmit }: AdminInviteFormProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<InviteFormValues>({
    resolver: zodResolver(inviteSchema),
    defaultValues: { email: '', fullName: '' },
  });

  // Clear the fields only once the invitation went out; a failed send (duplicate pending
  // invite, mail outage) keeps what was typed so it can be corrected or retried.
  useEffect(() => {
    if (status === 'success') reset();
  }, [status, reset]);

  const submit = (values: InviteFormValues) => {
    onSubmit(values);
  };

  return (
    <form onSubmit={handleSubmit(submit)} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          label="Full name"
          type="text"
          autoComplete="off"
          autoFocus
          placeholder="Jane Doe"
          error={errors.fullName?.message}
          {...register('fullName')}
        />
        <Input
          label="Admin email"
          type="email"
          autoComplete="off"
          placeholder="jane@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
      </div>
      <div>
        <Button
          type="submit"
          status={status}
          statusLabels={{ loading: 'Sending…', success: 'Invitation sent', error: "Couldn't send" }}
          onStatusSettled={onStatusSettled}
        >
          Send invitation
        </Button>
      </div>
    </form>
  );
}
