import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Button, Input, InlineAlert, PasswordInput } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { precise } from '@/shared/validation';
import { safeRedirectPath } from '@/shared/utils';
import { describeAuthFailure } from '@/shared/utils';
import { TWO_FACTOR_CODE } from '../utils/authErrors';
import { useAuthStore } from '../stores/authStore';
import { useLogin, useOAuthLogin, useVerifyEmail, useResendVerification } from '../hooks';
import { getDefaultRouteForUser } from '../utils/rbac';
import { OAuthButton } from './OAuthButton';
import { OtpInputGroup } from './OtpInputGroup';

const loginSchema = z.object({
  email: precise.email(),
  password: precise.passwordRequired(),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const setSession = useAuthStore((state) => state.setSession);
  const { mutate: doLogin, isPending, error, isError, reset, data, isSuccess } = useLogin();
  const { initiateOAuth, feedback } = useOAuthLogin();
  const verify = useVerifyEmail();
  const resend = useResendVerification();
  const [totpCode, setTotpCode] = useState('');
  const [verifyCode, setVerifyCode] = useState('');
  const [credentials, setCredentials] = useState<LoginFormValues | null>(null);
  // Capture email from the form so we still have it when login returns 403 NOT_VERIFIED
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const id = setTimeout(() => setResendCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [resendCooldown]);

  const {
    register,
    handleSubmit,
    clearErrors,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  const redirectTo = () => {
    const params = new URLSearchParams(location.search);
    const redirect = params.get('redirect');
    return safeRedirectPath(redirect) ?? ROUTES.DASHBOARD;
  };

  const twoFactorRequired = isError && error.message === TWO_FACTOR_CODE;

  // Verification needed when login succeeded but the user is not yet verified,
  // OR when the backend blocked login with ACCOUNT_NOT_VERIFIED (403).
  const needsVerification =
    (isSuccess && data ? !data.data.user.isVerified : false) ||
    (isError && error.message === 'ACCOUNT_NOT_VERIFIED');

  // Use the user email from the response when available, fall back to the
  // submitted email so we can show the prompt even for the 403 case.
  const emailForVerify = data?.data.user.email || submittedEmail;

  // The one inline reason shown above the submit button. Never a toast.
  const signInFailure =
    isError && !needsVerification && !twoFactorRequired
      ? describeAuthFailure(error, 'sign in')
      : null;

  const onSubmit = (values: LoginFormValues) => {
    clearErrors();
    setCredentials(values);
    setSubmittedEmail(values.email);
    doLogin(values);
  };

  const submitTotp = () => {
    if (!credentials || totpCode.length < 6) return;
    doLogin({ ...credentials, totpCode });
  };

  const submitVerification = () => {
    if (verifyCode.length < 6 || !emailForVerify) return;
    verify.mutate(
      { email: emailForVerify, code: verifyCode },
      {
        onSuccess: (response) => {
          setSession(response);
          const defaultRoute = getDefaultRouteForUser(response.data.user);
          const redirect = redirectTo();
          if (redirect && redirect !== ROUTES.DASHBOARD) {
            void navigate(redirect, { replace: true });
          } else {
            void navigate(defaultRoute, { replace: true });
          }
        },
      },
    );
  };

  const backToCredentials = () => {
    setTotpCode('');
    setVerifyCode('');
    reset();
  };

  const resendLoginCode = () => {
    if (!emailForVerify || resendCooldown > 0) return;
    resend.mutate(
      { email: emailForVerify },
      {
        onSuccess: () => {
          setResendCooldown(60);
        },
      },
    );
  };

  const verifyFailure = verify.isError ? describeAuthFailure(verify.error, 'verify') : null;
  const resendFailure = resend.isError ? describeAuthFailure(resend.error, 'send a code') : null;

  // ── Unverified email step ────────────────────────────────────────────────
  if (needsVerification) {
    return (
      <div className="flex flex-col gap-6">
        <p className="auth-sub">
          Verify your email to secure your account. We sent a 6-digit code to{' '}
          <strong>{emailForVerify}</strong>.
        </p>

        <div className="flex flex-col gap-4">
          <OtpInputGroup
            value={verifyCode}
            onChange={setVerifyCode}
            disabled={verify.isPending}
            autoFocus
          />

          {verifyFailure ? <InlineAlert tone="error">{verifyFailure}</InlineAlert> : null}
          {resendFailure ? <InlineAlert tone="error">{resendFailure}</InlineAlert> : null}

          <Button
            type="button"
            className="w-full"
            status={verify.isPending ? 'loading' : 'idle'}
            statusLabels={{ loading: 'Verifying your email…' }}
            disabled={verifyCode.length < 6}
            onClick={submitVerification}
          >
            Verify email
          </Button>

          <button
            type="button"
            className="auth-link"
            onClick={resendLoginCode}
            disabled={verify.isPending || resend.isPending || resendCooldown > 0}
          >
            {resendCooldown > 0 ? `Code sent. Resend in ${resendCooldown}s` : 'Resend code'}
          </button>

          <button
            type="button"
            className="auth-link auth-link--end"
            onClick={backToCredentials}
            disabled={verify.isPending}
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  // ── Two-factor step ──────────────────────────────────────────────────────
  if (twoFactorRequired && credentials) {
    const totpFailure =
      isError && error.message !== TWO_FACTOR_CODE ? describeAuthFailure(error, 'sign in') : null;
    return (
      <div className="flex flex-col gap-6">
        <p className="auth-sub">Enter the 6-digit code from your authenticator app.</p>

        <div className="flex flex-col gap-4">
          <OtpInputGroup
            value={totpCode}
            onChange={(value) => setTotpCode(value)}
            disabled={isPending}
            autoFocus
          />

          {totpFailure ? <InlineAlert tone="error">{totpFailure}</InlineAlert> : null}

          <Button
            type="button"
            className="w-full"
            status={isPending ? 'loading' : 'idle'}
            statusLabels={{ loading: 'Checking your code…' }}
            disabled={totpCode.length < 6}
            onClick={submitTotp}
          >
            Verify code
          </Button>

          <button
            type="button"
            className="auth-link"
            onClick={backToCredentials}
            disabled={isPending}
          >
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  // ── Main credential form ─────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        {signInFailure ? (
          <InlineAlert tone="error" title="Couldn't sign in">
            {signInFailure}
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

        <div className="flex flex-col gap-1">
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            placeholder="Enter your password"
            error={errors.password?.message}
            {...register('password')}
          />
          <Link to={ROUTES.FORGOT_PASSWORD} className="auth-link auth-link--end">
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          className="w-full"
          status={isPending ? 'loading' : 'idle'}
          statusLabels={{ loading: 'Signing in…' }}
        >
          Sign in
        </Button>
      </form>

      {feedback ? (
        <p className="auth-alert" role="status">
          {feedback}
        </p>
      ) : null}

      <div className="auth-divider" aria-hidden="true">
        <span className="auth-divider__label">or continue with</span>
      </div>

      <div className="flex flex-col gap-3">
        <OAuthButton provider="google" onClick={() => initiateOAuth('google')} />
        <OAuthButton provider="github" onClick={() => initiateOAuth('github')} />
      </div>

      <p className="auth-link-row">
        Do not have an account?{' '}
        <Link to={ROUTES.SIGNUP} className="auth-link">
          Sign up
        </Link>
      </p>
    </div>
  );
}
