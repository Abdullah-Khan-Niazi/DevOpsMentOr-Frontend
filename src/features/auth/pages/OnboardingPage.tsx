import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, InlineAlert, toast } from '@/shared/components';
import { ROUTES } from '@/shared/constants';
import { useAuthStore } from '@/features/auth';
import { extractInvitationToken } from '../utils/invitation';
import { useOnboardingStore, getStepOrder } from '../stores/onboardingStore';
import { useOAuthComplete } from '../hooks/useOAuth';
import { AuthLayout } from '../components/AuthLayout';
import {
  AccountTypeStep,
  CredentialsStep,
  OrganizationStep,
  InvitationStep,
  VerifyEmailStep,
} from '../components/onboarding/OnboardingSteps';
import type { AccountType, LoginResponse, OAuthCompleteCredentials, OAuthProvider } from '../types';
import '../styles/auth.css';

interface OAuthPending {
  pendingToken: string;
  provider: OAuthProvider;
  email: string;
  name: string;
}

interface OnboardingCopy {
  title: string;
}

function getOnboardingCopy(
  flow: 'email' | 'oauth' | null | undefined,
  step: string,
): OnboardingCopy {
  if (flow === 'oauth') {
    switch (step) {
      case 'account-type':
        return { title: 'One last step' };
      case 'organization':
        return {
          title: 'Name your organization',
        };
      case 'invitation':
        return {
          title: 'Join your organization',
        };
      default:
        return { title: 'Finishing up' };
    }
  }

  switch (step) {
    case 'credentials':
      return { title: 'Create your account' };
    case 'account-type':
      return {
        title: 'What best describes you?',
      };
    case 'organization':
      return { title: 'Set up your organization' };
    case 'invitation':
      return {
        title: 'Join your organization',
      };
    default:
      return { title: 'Verify your email' };
  }
}

function FinishStep({
  oauth,
  accountType,
  complete,
  reset,
  navigate,
}: {
  oauth: OAuthPending;
  accountType: AccountType | null;
  complete: ReturnType<typeof useOAuthComplete>;
  reset: () => void;
  navigate: ReturnType<typeof useNavigate>;
}) {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (!oauth?.pendingToken) {
      reset();
      void navigate(ROUTES.LOGIN, {
        replace: true,
        state: {
          notice:
            'Your Google or GitHub sign-in session expired before setup finished. Sign in with that provider again to continue.',
        },
      });
      return;
    }

    const effectiveType = accountType ?? 'individual';
    const trimmedName = oauth.name?.trim();
    const validFullName = trimmedName && trimmedName.length >= 2 ? trimmedName : undefined;

    let payload: OAuthCompleteCredentials;

    if (effectiveType === 'organization') {
      const org = useOnboardingStore.getState().organization;
      if (!org) {
        useOnboardingStore
          .getState()
          .setStepNotice(
            'Your organization details were not kept, so we opened the organization step. Enter them again to continue.',
          );
        useOnboardingStore.getState().setStep('organization');
        return;
      }
      payload = {
        accountType: 'organization',
        pendingToken: oauth.pendingToken,
        ...(validFullName ? { fullName: validFullName } : {}),
        organization: {
          name: org.name.trim(),
          slug: org.slug.trim(),
          website: org.website?.trim() || undefined,
          industry: org.industry?.trim() || undefined,
          billingEmail: org.billingEmail?.trim() || undefined,
        },
      };
    } else if (effectiveType === 'member') {
      const invitationCode = useOnboardingStore.getState().invitationCode;
      if (!invitationCode) {
        useOnboardingStore
          .getState()
          .setStepNotice(
            'Your invitation code was not kept, so we opened the invitation step. Paste the code or invite link to continue.',
          );
        useOnboardingStore.getState().setStep('invitation');
        return;
      }
      payload = {
        accountType: 'member',
        pendingToken: oauth.pendingToken,
        ...(validFullName ? { fullName: validFullName } : {}),
        invitationCode: invitationCode.trim(),
      };
    } else {
      payload = {
        accountType: 'individual',
        pendingToken: oauth.pendingToken,
        ...(validFullName ? { fullName: validFullName } : {}),
      };
    }

    complete.mutate(payload);
  }, [oauth, accountType, complete, reset, navigate]);

  return (
    <div className="flex flex-col gap-4">
      <p className="auth-status">Finishing your account...</p>
      {complete.isError ? (
        <p className="auth-alert auth-alert--error" role="alert">
          {complete.error.message}
        </p>
      ) : null}
      {complete.isError ? (
        <Button
          type="button"
          className="w-full"
          onClick={() => {
            reset();
            void navigate(ROUTES.LOGIN, { replace: true });
          }}
        >
          Start over
        </Button>
      ) : null}
    </div>
  );
}

export default function OnboardingPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const flow = useOnboardingStore((s) => s.flow);
  const oauth = useOnboardingStore((s) => s.oauth);
  const accountType = useOnboardingStore((s) => s.accountType);
  const step = useOnboardingStore((s) => s.step);
  const setStep = useOnboardingStore((s) => s.setStep);
  const stepNotice = useOnboardingStore((s) => s.stepNotice);
  const setStepNotice = useOnboardingStore((s) => s.setStepNotice);
  const reset = useOnboardingStore((s) => s.reset);
  const complete = useOAuthComplete();
  const [searchParams] = useSearchParams();
  const [password, setPassword] = useState('');

  const order = getStepOrder(flow ?? 'email', accountType ?? 'individual');
  const currentIndex = Math.max(0, order.indexOf(step));

  useEffect(() => {
    const rawInvite =
      searchParams.get('token') || searchParams.get('code') || searchParams.get('invite');
    if (rawInvite) {
      const extracted = extractInvitationToken(rawInvite);
      if (extracted) {
        useOnboardingStore.getState().setAccountType('member');
        useOnboardingStore.getState().setInvitationCode(extracted);
      }
    }
  }, [searchParams]);

  useEffect(() => {
    if (isAuthenticated) {
      void navigate(ROUTES.DASHBOARD, { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    if (!isAuthenticated && flow !== 'oauth' && !oauth && flow !== 'email') {
      void navigate(ROUTES.LOGIN, { replace: true });
    }
  }, [isAuthenticated, flow, oauth, navigate]);

  useEffect(() => {
    if (step === 'verify' && !password) {
      setStep('credentials');
    }
  }, [step, password, setStep]);

  if (isAuthenticated) {
    return (
      <div className="auth-page auth-page--center">
        <p className="auth-status">Redirecting to your dashboard...</p>
      </div>
    );
  }

  if (flow !== 'oauth' && !oauth && flow !== 'email') {
    return (
      <div className="auth-page auth-page--center">
        <p className="auth-status">Redirecting to sign in...</p>
      </div>
    );
  }

  const goNext = () => {
    const ord = getStepOrder(flow ?? 'email', useOnboardingStore.getState().accountType);
    const index = ord.indexOf(step);
    setStepNotice(null);
    setStep(ord[index + 1] ?? step);
  };
  const goBack = () => {
    const ord = getStepOrder(flow ?? 'email', useOnboardingStore.getState().accountType);
    const index = ord.indexOf(step);
    setStepNotice(null);
    if (index > 0) setStep(ord[index - 1]);
  };

  const onVerified = (data: LoginResponse) => {
    useAuthStore.getState().setSession(data);
    reset();
    toast.success('Email verified. You are signed in.');
    void navigate(ROUTES.DASHBOARD, { replace: true });
  };

  const renderStep = () => {
    if (step === 'account-type') return <AccountTypeStep onNext={goNext} />;
    if (step === 'credentials')
      return (
        <CredentialsStep
          onNext={goNext}
          onBack={goBack}
          password={password}
          onPasswordChange={setPassword}
        />
      );
    if (step === 'organization') return <OrganizationStep onNext={goNext} onBack={goBack} />;
    if (step === 'invitation') return <InvitationStep onNext={goNext} onBack={goBack} />;
    if (step === 'verify')
      return <VerifyEmailStep onVerified={onVerified} password={password} onBack={goBack} />;
    if (step === 'finish' && oauth) {
      return (
        <FinishStep
          oauth={oauth}
          accountType={accountType}
          complete={complete}
          reset={reset}
          navigate={navigate}
        />
      );
    }
    return (
      <div className="flex flex-col gap-4">
        <p className="auth-status">Setting up your workspace...</p>
      </div>
    );
  };

  return (
    <AuthLayout title={getOnboardingCopy(flow, step).title}>
      <div className="auth-onboarding-body">
        {stepNotice && (step === 'organization' || step === 'invitation') ? (
          <InlineAlert tone="warning">{stepNotice}</InlineAlert>
        ) : null}
        {renderStep()}
      </div>

      {step !== 'finish' ? (
        <>
          {step !== 'credentials' ? (
            <button
              type="button"
              className="auth-link auth-link--end"
              onClick={() => {
                if (currentIndex > 0) {
                  goBack();
                  return;
                }
                reset();
                void navigate(ROUTES.LOGIN, { replace: true });
              }}
            >
              Back
            </button>
          ) : null}
          <p className="auth-link-row">
            Already have an account?{' '}
            <Link to={ROUTES.LOGIN} className="auth-link">
              Sign in
            </Link>
          </p>
        </>
      ) : null}
    </AuthLayout>
  );
}
