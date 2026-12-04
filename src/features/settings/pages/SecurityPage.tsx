import { useMemo, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  Button,
  Card,
  ConfirmDialog,
  InlineAlert,
  LoadingState,
  PasswordInput,
  PasswordRules,
  toast,
  type ButtonStatus,
} from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { precise } from '@/shared/validation';

import { asApiError, describeAuthFailure } from '@/shared/utils';
import { use2fa } from '@/features/auth/hooks';
import { useAuthStore } from '@/features/auth/stores/authStore';
import { authService } from '@/features/auth/services';
import { OtpInputGroup } from '@/features/auth/components/OtpInputGroup';
import { QRCodeDisplay } from '@/features/auth/components/QRCodeDisplay';
import '@/shared/styles/app.css';
import './SettingsSecurity.css';

type PasswordFormValues = {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
};

const ALREADY_ENABLED = 'Two-factor authentication is already enabled.';

type TwoFactorState = 'loading' | 'disabled' | 'setup' | 'enabled' | 'verifying-disable';

interface TwoFactorSetup {
  secret: string;
  otpAuthUri: string;
}

export default function SecurityPage() {
  const { enable, verify, disable } = use2fa();
  const twoFactorEnabled = useAuthStore((state) => state.user?.twoFactorEnabled);
  const [flowState, setFlowState] = useState<'setup' | 'verifying-disable' | null>(null);
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [code, setCode] = useState('');
  const [disablePassword, setDisablePassword] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);

  // Derive the active state from flowState if in a setup/disable workflow,
  // or dynamically from the auth store's twoFactorEnabled flag.
  const state: TwoFactorState =
    flowState ??
    (twoFactorEnabled === undefined ? 'loading' : twoFactorEnabled ? 'enabled' : 'disabled');

  const handleEnable = () => {
    setSetupError(null);
    enable.mutate(undefined, {
      onSuccess: (nextSetup) => {
        setSetup(nextSetup);
        setFlowState('setup');
      },
      onError: (error) => {
        if (error.message === ALREADY_ENABLED) {
          const user = useAuthStore.getState().user;
          if (user) {
            useAuthStore.getState().setUser({ ...user, twoFactorEnabled: true });
          }
          setFlowState(null);
        } else {
          toast.error(error.message, { action: { label: 'Retry', onClick: handleEnable } });
        }
      },
    });
  };

  const handleVerify = () => {
    if (!setup || code.length < 6) return;
    // The pending secret lives server-side; only the confirmation code is sent.
    verify.mutate(
      { code },
      {
        onSuccess: () => {
          toast.success('2FA enabled successfully.');
          setCode('');
          setSetup(null);
          const user = useAuthStore.getState().user;
          if (user) {
            useAuthStore.getState().setUser({ ...user, twoFactorEnabled: true });
          }
          setFlowState(null);
        },
        onError: (error) => setSetupError(error.message),
      },
    );
  };

  const handleDisable = () => {
    if (code.length < 6 || disablePassword.length === 0) return;
    // Step-up: the server requires both the TOTP code and the account password.
    disable.mutate(
      { code, password: disablePassword },
      {
        onSuccess: () => {
          toast.success('2FA disabled.');
          setCode('');
          setDisablePassword('');
          const user = useAuthStore.getState().user;
          if (user) {
            useAuthStore.getState().setUser({ ...user, twoFactorEnabled: false });
          }
          setFlowState(null);
        },
        onError: (error) => setSetupError(error.message),
      },
    );
  };

  return (
    <div>
      <header className="app-page-header">
        <h1 className="app-page-header__title">Security</h1>
        <p className="app-page-header__description">
          Two-factor authentication adds a code from your authenticator app to every sign in.
        </p>
      </header>

      <div className="settings-stack">
        {state === 'loading' ? (
          <Card className="settings-card">
            <LoadingState label="Loading security settings" />
          </Card>
        ) : null}

        {state === 'disabled' ? (
          <Card className="settings-card">
            <h2 className="settings-card__title">Two-factor authentication</h2>
            <p className="settings-card__body">
              2FA is currently disabled. When enabled, sign in requires a 6-digit code from your
              authenticator app.
            </p>
            <div>
              <Button
                type="button"
                onClick={handleEnable}
                status={enable.isPending ? 'loading' : 'idle'}
                statusLabels={{ loading: 'Starting 2FA setup…' }}
              >
                Enable 2FA
              </Button>
            </div>
          </Card>
        ) : null}

        {state === 'setup' ? (
          <Card className="settings-card">
            <h2 className="settings-card__title">Scan to set up</h2>
            <div className="settings-2fa">
              {setup ? <QRCodeDisplay otpAuthUri={setup.otpAuthUri} /> : null}

              {setup ? (
                <div className="settings-2fa__secret">
                  <span className="settings-2fa__label">Manual entry secret</span>
                  <code className="settings-2fa__secret-value">{setup.secret}</code>
                </div>
              ) : null}

              <p className="settings-card__body">
                Scan the QR code with your authenticator app, then enter the 6-digit code to confirm
                setup.
              </p>

              <OtpInputGroup value={code} onChange={setCode} disabled={verify.isPending} />

              {setupError ? (
                <p className="auth-alert auth-alert--error" role="alert">
                  {setupError}
                </p>
              ) : null}

              <div className="settings-actions">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setFlowState(null);
                    setCode('');
                    setSetup(null);
                    setSetupError(null);
                  }}
                  disabled={verify.isPending}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleVerify}
                  status={verify.isPending ? 'loading' : 'idle'}
                  statusLabels={{ loading: 'Confirming code…' }}
                  disabled={code.length < 6}
                >
                  Verify and enable
                </Button>
              </div>
            </div>
          </Card>
        ) : null}

        {state === 'enabled' || state === 'verifying-disable' ? (
          <Card className="settings-card">
            <h2 className="settings-card__title">Two-factor authentication</h2>

            {state === 'enabled' ? (
              <>
                <p className="settings-card__body">
                  2FA is enabled. You will be asked for a 6-digit code at every sign in.
                </p>
                <div>
                  <Button
                    type="button"
                    variant="danger"
                    onClick={() => {
                      setCode('');
                      setDisablePassword('');
                      setSetupError(null);
                      setFlowState('verifying-disable');
                    }}
                  >
                    Disable 2FA
                  </Button>
                </div>
              </>
            ) : (
              <div className="settings-2fa">
                <p className="settings-card__body">
                  To disable 2FA, confirm the current code from your authenticator app and enter
                  your account password.
                </p>
                <OtpInputGroup value={code} onChange={setCode} disabled={disable.isPending} />

                <div className="w-full">
                  <PasswordInput
                    id="disable-2fa-password"
                    label="Account password"
                    autoComplete="current-password"
                    value={disablePassword}
                    onChange={(e) => setDisablePassword(e.target.value)}
                    disabled={disable.isPending}
                    placeholder="Enter your account password to confirm"
                  />
                </div>

                {setupError ? (
                  <p className="auth-alert auth-alert--error" role="alert">
                    {setupError}
                  </p>
                ) : null}

                <div className="settings-actions">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setFlowState(null);
                      setCode('');
                      setDisablePassword('');
                      setSetupError(null);
                    }}
                    disabled={disable.isPending}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    onClick={handleDisable}
                    status={disable.isPending ? 'loading' : 'idle'}
                    statusLabels={{ loading: 'Turning off 2FA…' }}
                    disabled={code.length < 6 || disablePassword.length === 0}
                  >
                    Confirm disable
                  </Button>
                </div>
              </div>
            )}
          </Card>
        ) : null}

        <PasswordManagementCard />
        <SignOutAllCard />
      </div>
    </div>
  );
}

function PasswordManagementCard() {
  const { data: me, refetch } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => authService.getMe(),
  });

  const hasPassword = Boolean(me?.hasPassword);
  const [status, setStatus] = useState<ButtonStatus>('idle');
  const [saveError, setSaveError] = useState<string | null>(null);

  const schema = useMemo(
    () =>
      precise.matchFields(
        z
          .object({
            currentPassword: z.string(),
            newPassword: precise.password(),
            confirmPassword: z.string(),
          })
          .superRefine((values, ctx) => {
            if (hasPassword && values.currentPassword.trim() === '') {
              ctx.addIssue({
                code: 'custom',
                path: ['currentPassword'],
                message: 'Enter your current password',
              });
            }
          }),
        'newPassword',
        'confirmPassword',
      ),
    [hasPassword],
  );

  const {
    register,
    handleSubmit,
    reset,
    control,
    formState: { errors },
  } = useForm<PasswordFormValues>({
    resolver: zodResolver(schema),
    mode: 'onTouched',
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  const newPassword = useWatch({ control, name: 'newPassword' }) ?? '';
  const action = hasPassword ? 'change the password' : 'set the password';

  const onSubmit = async (values: PasswordFormValues) => {
    setSaveError(null);
    setStatus('loading');
    try {
      await authService.setPassword({
        currentPassword: hasPassword ? values.currentPassword : undefined,
        newPassword: values.newPassword,
      });
      setStatus('success');
      reset();
      void refetch();
    } catch (err: unknown) {
      const apiError = asApiError(err);
      setSaveError(describeAuthFailure(apiError, action));
      setStatus('error');
    }
  };

  return (
    <Card className="settings-card">
      <h2 className="settings-card__title">
        {hasPassword ? 'Change password' : 'Set account password'}
      </h2>
      <p className="settings-card__body">
        {hasPassword
          ? 'Update your current account password. Ensure it has at least 8 characters.'
          : 'Add a password so you can sign in with your email address in addition to Google or GitHub.'}
      </p>

      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex max-w-md flex-col gap-4 pt-2"
        noValidate
      >
        {saveError ? (
          <InlineAlert tone="error" title="Password not updated">
            {saveError}
          </InlineAlert>
        ) : null}

        {hasPassword ? (
          <PasswordInput
            id="settings-current-password"
            label="Current password"
            autoComplete="current-password"
            placeholder="Enter your current password"
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
        ) : null}

        <PasswordInput
          id="settings-new-password"
          label="New password"
          autoComplete="new-password"
          placeholder="At least 8 characters"
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <PasswordRules value={newPassword} />

        <PasswordInput
          id="settings-confirm-password"
          label="Confirm new password"
          autoComplete="new-password"
          placeholder="Re-enter new password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <div>
          <Button
            type="submit"
            status={status}
            statusLabels={{
              loading: hasPassword ? 'Changing password…' : 'Setting password…',
              success: hasPassword ? 'Password changed' : 'Password set',
              error: "Couldn't update",
            }}
            onStatusSettled={() => setStatus('idle')}
          >
            {hasPassword ? 'Change password' : 'Set password'}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function SignOutAllCard() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const clearSession = useAuthStore((state) => state.clearSession);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signOutAll = useMutation<void, Error, void>({
    mutationFn: () => authService.logoutAll(),
    onSuccess: () => {
      clearSession();
      queryClient.clear();
      void navigate(ROUTES.LOGIN, { replace: true });
    },
    onError: (err) => {
      setConfirmOpen(false);
      setError(err.message);
    },
  });

  return (
    <Card className="settings-card">
      <h2 className="settings-card__title">Sign out of all sessions</h2>
      <p className="settings-card__body">Ends every session on every device, including this one.</p>
      {error ? (
        <p className="auth-alert auth-alert--error" role="alert">
          {error}
        </p>
      ) : null}
      <div>
        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            setError(null);
            setConfirmOpen(true);
          }}
        >
          Sign out of all sessions
        </Button>
      </div>
      <ConfirmDialog
        open={confirmOpen}
        title="Sign out of all sessions?"
        message="You will be signed out everywhere and need to sign in again."
        confirmLabel="Sign out everywhere"
        tone="danger"
        statusLabels={{ loading: 'Signing out…' }}
        isLoading={signOutAll.isPending}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={() => signOutAll.mutate()}
      />
    </Card>
  );
}
