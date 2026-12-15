import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Button, InlineAlert, Input, LoadingState, PasswordInput } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { getErrorMessage } from '@/shared/services';
import { precise } from '@/shared/validation';
import { authService } from '@/features/auth/services';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { getDefaultRouteForUser } from '@/features/auth/utils/rbac';
import { AuthLayout } from '@/features/auth/components/AuthLayout';
import '@/features/auth/styles/auth.css';

const newAccountSchema = precise.matchFields(
  z.object({
    username: z
      .string()
      .min(3, 'Username must be at least 3 characters')
      .max(50)
      .regex(/^[a-zA-Z0-9_.-]+$/, 'Use letters, numbers, underscores, periods and hyphens only'),
    password: precise.password(),
    confirmPassword: z.string(),
  }),
  'password',
  'confirmPassword',
);

const existingAccountSchema = z.object({
  password: z.string().min(1, 'Enter the password of your existing account'),
});

type NewAccountValues = z.infer<typeof newAccountSchema>;
type ExistingAccountValues = z.infer<typeof existingAccountSchema>;

function formatWhen(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ''
    : date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

/** Landing for the platform-administrator invitation email. */
export default function AdminAcceptInvitePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';

  const preview = useQuery({
    queryKey: ['auth', 'admin-invite', token],
    queryFn: () => authService.previewAdminInvite(token),
    enabled: token.length > 0,
    retry: false,
  });

  if (!token) {
    return (
      <AuthLayout title="This link is incomplete" scene="invitation">
        <div className="flex flex-col gap-4">
          <InlineAlert tone="error">
            The invitation link is missing its token. Open the link from your email again, or ask
            the platform administrator who invited you to resend it.
          </InlineAlert>
          <Button className="w-full" href={ROUTES.HOME} autoFocus>
            Back to home
          </Button>
        </div>
      </AuthLayout>
    );
  }

  if (preview.isLoading) {
    return (
      <AuthLayout title="Checking your invitation" scene="invitation">
        <div aria-busy="true">
          <LoadingState label="Checking your invitation" />
        </div>
      </AuthLayout>
    );
  }

  if (preview.isError || !preview.data) {
    const offline =
      preview.error &&
      'kind' in preview.error &&
      (preview.error.kind === 'network' || preview.error.kind === 'timeout');
    return (
      <AuthLayout title="This invitation can't be used" scene="invitation">
        <div className="flex flex-col gap-4">
          <InlineAlert tone="error">
            {offline
              ? 'We could not reach the server. Check your connection and try again.'
              : getErrorMessage(
                  preview.error,
                  'This invitation is invalid, expired or already used. Ask the administrator who invited you to send a new one.',
                )}
          </InlineAlert>
          {offline ? (
            <Button className="w-full" autoFocus onClick={() => void preview.refetch()}>
              Try again
            </Button>
          ) : null}
          <Button
            variant={offline ? 'secondary' : 'primary'}
            className="w-full"
            href={ROUTES.LOGIN}
            autoFocus={!offline}
          >
            Go to sign in
          </Button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AcceptForm
      token={token}
      invite={preview.data}
      onDone={(route) => void navigate(route, { replace: true })}
    />
  );
}

function AcceptForm({
  token,
  invite,
  onDone,
}: {
  token: string;
  invite: { email: string; fullName: string; expiresAt: string; accountExists: boolean };
  onDone: (route: string) => void;
}) {
  const [isPending, setIsPending] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activatedNeedsSignIn, setActivatedNeedsSignIn] = useState(false);

  const newForm = useForm<NewAccountValues>({
    resolver: zodResolver(newAccountSchema),
    defaultValues: { username: '', password: '', confirmPassword: '' },
  });
  const existingForm = useForm<ExistingAccountValues>({
    resolver: zodResolver(existingAccountSchema),
    defaultValues: { password: '' },
  });

  const finish = async (password: string) => {
    try {
      const session = await authService.login({ email: invite.email, password });
      useAuthStore.getState().setSession(session);
      onDone(getDefaultRouteForUser(session.data.user));
    } catch {
      setActivatedNeedsSignIn(true);
    }
  };

  const submit = async (username: string, password: string) => {
    setIsPending(true);
    setErrorMessage(null);
    try {
      await authService.acceptAdminInvite({
        token,
        email: invite.email,
        password,
        fullName: invite.fullName,
        username,
      });
      await finish(password);
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'The invitation could not be accepted. Try again.'));
    } finally {
      setIsPending(false);
    }
  };

  if (activatedNeedsSignIn) {
    return (
      <AuthLayout title="Your admin access is active" scene="finish">
        <div className="flex flex-col gap-4">
          <InlineAlert tone="success">
            You are now a platform administrator. Sign in to open the admin dashboard.
          </InlineAlert>
          <Button className="w-full" href={ROUTES.LOGIN} autoFocus>
            Go to sign in
          </Button>
        </div>
      </AuthLayout>
    );
  }

  const expires = formatWhen(invite.expiresAt);
  const emailLocal = invite.email.split('@')[0] ?? 'admin';
  const fallbackUsername = emailLocal.replace(/[^a-zA-Z0-9_.-]/g, '_').padEnd(3, '_');

  return (
    <AuthLayout
      title={invite.accountExists ? 'Accept admin access' : 'Activate your admin account'}
      subtitle={`${invite.fullName}, you are invited as a platform administrator.${expires ? ` Expires ${expires}.` : ''}`}
      scene="invitation"
      invitation={{
        headline: `${invite.fullName}, you are invited to administer DevOpsMentOr`,
        rows: [
          ['Role', 'Platform administrator'],
          ...(expires ? ([['Expires', expires]] as const) : []),
        ],
      }}
    >
      {invite.accountExists ? (
        <form
          onSubmit={existingForm.handleSubmit(
            (values) => void submit(fallbackUsername, values.password),
          )}
          className="flex flex-col gap-4"
          noValidate
        >
          <Input label="Email address" type="email" value={invite.email} readOnly />
          <PasswordInput
            label="Your current password"
            autoComplete="current-password"
            hint={`An account for ${invite.email} already exists. Enter its password to add admin access.`}
            autoFocus
            error={existingForm.formState.errors.password?.message}
            {...existingForm.register('password')}
          />
          {errorMessage ? <InlineAlert tone="error">{errorMessage}</InlineAlert> : null}
          <Button
            type="submit"
            className="w-full"
            isLoading={isPending}
            statusLabels={{ loading: 'Accepting…' }}
          >
            Accept invitation
          </Button>
        </form>
      ) : (
        <form
          onSubmit={newForm.handleSubmit((values) => void submit(values.username, values.password))}
          className="flex flex-col gap-4"
          noValidate
        >
          <Input
            label="Email address"
            type="email"
            value={invite.email}
            readOnly
            autoComplete="email"
          />
          <Input
            label="Username"
            type="text"
            autoComplete="username"
            placeholder="johndoe"
            autoFocus
            error={newForm.formState.errors.username?.message}
            {...newForm.register('username')}
          />
          <PasswordInput
            label="Password"
            autoComplete="new-password"
            placeholder="Min. 8 characters"
            error={newForm.formState.errors.password?.message}
            {...newForm.register('password')}
          />
          <PasswordInput
            label="Confirm password"
            autoComplete="new-password"
            placeholder="Re-enter password"
            error={newForm.formState.errors.confirmPassword?.message}
            {...newForm.register('confirmPassword')}
          />
          {errorMessage ? <InlineAlert tone="error">{errorMessage}</InlineAlert> : null}
          <Button
            type="submit"
            className="w-full"
            isLoading={isPending}
            statusLabels={{ loading: 'Activating…' }}
          >
            Activate admin account
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
