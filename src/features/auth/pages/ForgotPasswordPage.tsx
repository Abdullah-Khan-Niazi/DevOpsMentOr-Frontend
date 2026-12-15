import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button, Input, InlineAlert } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { precise } from '@/shared/validation';
import { useForgotPassword } from '../hooks';
import { AuthLayout } from '../components/AuthLayout';
import { describeAuthFailure } from '@/shared/utils';
import { focusFirstInvalid } from '../utils/focusFirstInvalid';
import '../styles/auth.css';

const forgotSchema = z.object({
  email: precise.email(),
});

type ForgotFormValues = z.infer<typeof forgotSchema>;

export default function ForgotPasswordPage() {
  const [sentTo, setSentTo] = useState<string | null>(null);
  const forgot = useForgotPassword();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setFocus,
    formState: { errors },
  } = useForm<ForgotFormValues>({
    resolver: zodResolver(forgotSchema),
    shouldFocusError: false,
    mode: 'onTouched',
    defaultValues: { email: '' },
  });

  const onSubmit = (values: ForgotFormValues) => {
    forgot.mutate(
      { email: values.email },
      {
        onSuccess: () => {
          setSentTo(values.email);
        },
      },
    );
  };

  const failure = forgot.isError ? describeAuthFailure(forgot.error, 'send the reset code') : null;

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" subtitle="The reset code is on its way." scene="verify">
        <div className="flex flex-col gap-4">
          <p className="auth-alert" role="status">
            If an account exists for <strong className="ugc">{sentTo}</strong>, a reset code is on
            its way. It expires in 15 minutes, so use it soon.
          </p>

          <Button
            type="button"
            className="w-full"
            onClick={() =>
              void navigate(ROUTES.RESET_PASSWORD, { state: { email: sentTo }, replace: false })
            }
          >
            Enter reset code
          </Button>

          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => {
              forgot.reset();
              setSentTo(null);
            }}
          >
            Use a different email
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Forgot your password?"
      subtitle="Tell us your email and we will send a reset code."
      scene="recover"
    >
      <div className="flex flex-col gap-4">
        <form
          className="flex flex-col gap-4"
          onSubmit={handleSubmit(onSubmit, focusFirstInvalid(setFocus))}
          noValidate
        >
          {failure ? (
            <InlineAlert tone="error" title="Couldn't send the code">
              {failure}
            </InlineAlert>
          ) : null}

          <Input
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <Button
            type="submit"
            className="w-full"
            status={forgot.isPending ? 'loading' : forgot.isError ? 'error' : 'idle'}
            statusLabels={{ loading: 'Sending reset code…', error: "Couldn't send the code" }}
          >
            Send reset code
          </Button>
        </form>

        <p className="auth-link-row">
          Remembered it?{' '}
          <Link to={ROUTES.LOGIN} className="auth-link">
            Back to sign in
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
