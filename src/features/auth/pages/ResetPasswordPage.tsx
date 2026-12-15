import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import {
  Button,
  Input,
  InlineAlert,
  PasswordInput,
  PasswordRules,
  toast,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { precise } from '@/shared/validation';
import { useResetPassword } from '../hooks';
import { AuthLayout } from '../components/AuthLayout';
import { OtpInputGroup } from '../components/OtpInputGroup';
import { describeAuthFailure } from '@/shared/utils';
import { focusFirstInvalid } from '../utils/focusFirstInvalid';
import '../styles/auth.css';

const resetSchema = precise.matchFields(
  z.object({
    email: precise.email(),
    password: precise.password(),
    confirmPassword: z.string(),
  }),
  'password',
  'confirmPassword',
);

type ResetFormValues = z.infer<typeof resetSchema>;

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [code, setCode] = useState('');
  const [codeTouched, setCodeTouched] = useState(false);
  const reset = useResetPassword();

  // Pre-populate email from ForgotPasswordPage navigation state.
  const prefillEmail = (location.state as { email?: string } | null)?.email ?? '';

  const {
    register,
    handleSubmit,
    control,
    setFocus,
    formState: { errors },
  } = useForm<ResetFormValues>({
    resolver: zodResolver(resetSchema),
    shouldFocusError: false,
    mode: 'onTouched',
    defaultValues: { email: prefillEmail, password: '', confirmPassword: '' },
  });

  const password = useWatch({ control, name: 'password' }) ?? '';
  const codeMissing = codeTouched && code.length < 6;
  const resetFailure = reset.isError
    ? describeAuthFailure(reset.error, 'reset the password')
    : null;

  const onSubmit = (values: ResetFormValues) => {
    if (code.length < 6) {
      setCodeTouched(true);
      return;
    }
    reset.mutate(
      { email: values.email, code, newPassword: values.password },
      {
        onSuccess: (data) => {
          toast.success(data.data.message);
          void navigate(ROUTES.LOGIN, { replace: true, state: { reset: true } });
        },
      },
    );
  };

  return (
    <AuthLayout title="Choose a new password" scene="recover">
      <div className="flex flex-col gap-4">
        <form
          onSubmit={handleSubmit(onSubmit, focusFirstInvalid(setFocus))}
          className="flex flex-col gap-4"
          noValidate
        >
          {resetFailure ? (
            <InlineAlert tone="error" title="Couldn't reset the password">
              {resetFailure}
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

          <div className="otp-field">
            <span className="otp-field__label">Reset code</span>
            <OtpInputGroup
              value={code}
              onChange={(value) => {
                setCode(value);
                if (value.length >= 6) setCodeTouched(false);
              }}
              busy={reset.isPending}
              aria-label="6-digit reset code"
            />
            {codeMissing ? (
              <p className="auth-field-error" role="alert">
                Enter all 6 digits of the reset code from your email.
              </p>
            ) : null}
          </div>

          <PasswordInput
            label="New password"
            autoComplete="new-password"
            placeholder="8+ characters"
            error={errors.password?.message}
            {...register('password')}
          />
          <PasswordRules value={password} />

          <PasswordInput
            label="Confirm new password"
            autoComplete="new-password"
            placeholder="Type it again"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <Button
            type="submit"
            className="w-full"
            status={
              reset.isPending
                ? 'loading'
                : reset.isError
                  ? 'error'
                  : reset.isSuccess
                    ? 'success'
                    : 'idle'
            }
            statusLabels={{
              loading: 'Resetting password…',
              success: 'Password reset',
              error: "Couldn't reset password",
            }}
          >
            Reset password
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
